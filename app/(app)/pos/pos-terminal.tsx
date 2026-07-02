"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  ChevronsUpDown,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { agorotToShekels, formatAgorot, shekelsToAgorot } from "@/lib/money";
import {
  addSaleItem,
  completeSale,
  createDraftSale,
  getSale,
  listClientAppointments,
  removeSaleItem,
  setOrderDiscount,
  updateSaleItem,
  type ClientAppointmentOption,
  type SaleView,
} from "./actions";
import type {
  Locale,
  PaymentMethod,
  Product,
  SaleItem,
  Treatment,
} from "@/types/database";

export interface ClientOption {
  id: string;
  name: string | null;
  phone: string;
}

export interface RecentSale {
  id: string;
  receipt_number: number | null;
  total_agorot: number;
  status: string;
  completed_at: string | null;
  client_id: string;
  client_name: string | null;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  "cash",
  "bank_transfer",
  "check",
  "card",
  "bit",
];

export function PosTerminal({
  clients,
  treatments,
  products,
  recentSales,
}: {
  clients: ClientOption[];
  treatments: Treatment[];
  products: Product[];
  recentSales: RecentSale[];
}) {
  const t = useTranslations("pos");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [client, setClient] = useState<ClientOption | null>(null);
  const [appointmentId, setAppointmentId] = useState<string>("none");
  const [appointments, setAppointments] = useState<ClientAppointmentOption[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [sale, setSale] = useState<SaleView | null>(null);
  const [discountInput, setDiscountInput] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const items = sale?.items ?? [];
  const isEmpty = items.length === 0;

  // Load a client's appointments when one is picked (before a draft exists).
  useEffect(() => {
    if (!client || draftId) return;
    let cancelled = false;
    listClientAppointments(client.id).then((appts) => {
      if (!cancelled) setAppointments(appts);
    });
    return () => {
      cancelled = true;
    };
  }, [client, draftId]);

  async function refresh(id: string) {
    const next = await getSale(id);
    if (next) setSale(next);
  }

  /** Ensures a draft exists, returning its id (or null on failure). */
  async function ensureDraft(): Promise<string | null> {
    if (draftId) return draftId;
    if (!client) {
      toast.error(t("noClient"));
      return null;
    }
    const result = await createDraftSale({
      clientId: client.id,
      appointmentId: appointmentId === "none" ? null : appointmentId,
    });
    if (result.error || !result.id) {
      toast.error(result.error ?? "error");
      return null;
    }
    setDraftId(result.id);
    return result.id;
  }

  function addProduct(product: Product) {
    startTransition(async () => {
      const id = await ensureDraft();
      if (!id) return;
      const result = await addSaleItem(id, {
        kind: "product",
        productId: product.id,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await refresh(id);
    });
  }

  function addService(treatment: Treatment, unitPriceShekels: number) {
    startTransition(async () => {
      const id = await ensureDraft();
      if (!id) return;
      const result = await addSaleItem(id, {
        kind: "service",
        treatmentId: treatment.id,
        unitPriceAgorot: shekelsToAgorot(unitPriceShekels),
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await refresh(id);
    });
  }

  function patchItem(
    itemId: string,
    patch: { quantity?: number; unitPriceAgorot?: number; lineDiscountAgorot?: number },
  ) {
    if (!draftId) return;
    startTransition(async () => {
      const result = await updateSaleItem(draftId, itemId, patch);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await refresh(draftId);
    });
  }

  function removeItem(itemId: string) {
    if (!draftId) return;
    startTransition(async () => {
      const result = await removeSaleItem(draftId, itemId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await refresh(draftId);
    });
  }

  function applyDiscount() {
    if (!draftId) return;
    const shekels = Number.parseFloat(discountInput);
    const agorot = Number.isFinite(shekels) && shekels > 0 ? shekelsToAgorot(shekels) : 0;
    startTransition(async () => {
      const result = await setOrderDiscount(draftId, agorot);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await refresh(draftId);
    });
  }

  function newSale() {
    setClient(null);
    setAppointmentId("none");
    setAppointments([]);
    setDraftId(null);
    setSale(null);
    setDiscountInput("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      {/* Left: client + catalog */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("selectClient")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ClientPicker
              clients={clients}
              value={client}
              disabled={!!draftId}
              onSelect={setClient}
            />
            {client && !draftId && appointments.length > 0 ? (
              <div className="grid gap-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("linkAppointment")}
                </Label>
                <Select
                  value={appointmentId}
                  onValueChange={(v) => v && setAppointmentId(v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{tc("none")}</SelectItem>
                    {appointments.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {new Date(a.scheduled_at).toLocaleString()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <CatalogPicker
          treatments={treatments}
          products={products}
          locale={locale}
          disabled={pending}
          onAddProduct={addProduct}
          onAddService={addService}
        />
      </div>

      {/* Right: cart */}
      <div className="space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart className="size-4" />
              {t("title")}
            </CardTitle>
            {draftId ? (
              <Button variant="ghost" size="sm" onClick={newSale}>
                {tc("new")}
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {isEmpty ? (
              <EmptyState icon={ShoppingCart} title={t("emptyCart")} />
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <CartRow
                    key={item.id}
                    item={item}
                    locale={locale}
                    disabled={pending}
                    onQuantity={(q) => patchItem(item.id, { quantity: q })}
                    onUnitPrice={(agorot) =>
                      patchItem(item.id, { unitPriceAgorot: agorot })
                    }
                    onLineDiscount={(agorot) =>
                      patchItem(item.id, { lineDiscountAgorot: agorot })
                    }
                    onRemove={() => removeItem(item.id)}
                  />
                ))}
              </div>
            )}

            {!isEmpty && sale ? (
              <div className="space-y-2 border-t pt-3 text-sm">
                <Row label={t("subtotal")}>
                  <Money agorot={sale.subtotal_agorot} locale={locale} />
                </Row>
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-muted-foreground">
                    {t("orderDiscount")}
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      dir="ltr"
                      className="h-8 w-24 text-end tabular-nums"
                      value={discountInput}
                      placeholder={String(agorotToShekels(sale.discount_agorot))}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      onBlur={applyDiscount}
                    />
                  </div>
                </div>
                <Row label={t("total")} strong>
                  <Money agorot={sale.total_agorot} locale={locale} strong />
                </Row>
              </div>
            ) : null}

            <Button
              className="w-full"
              disabled={isEmpty || pending}
              onClick={() => setCheckoutOpen(true)}
            >
              {t("checkout")}
            </Button>
          </CardContent>
        </Card>

        {recentSales.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("recentSales")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {recentSales.map((s) => (
                <Link
                  key={s.id}
                  href={`/pos/receipt/${s.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <span className="truncate">
                    <span className="text-muted-foreground tabular-nums">
                      #{s.receipt_number}
                    </span>{" "}
                    {s.client_name ?? tc("none")}
                  </span>
                  <Money agorot={s.total_agorot} locale={locale} />
                </Link>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>

      {sale ? (
        <CheckoutDialog
          open={checkoutOpen}
          onOpenChange={setCheckoutOpen}
          total={sale.total_agorot}
          locale={locale}
          onComplete={(payment) => {
            if (!draftId) return;
            startTransition(async () => {
              const result = await completeSale(draftId, payment);
              if (result.error) {
                toast.error(result.error);
                return;
              }
              toast.success(t("saleCompleted"));
              setCheckoutOpen(false);
              router.push(`/pos/receipt/${draftId}`);
            });
          }}
          pending={pending}
        />
      ) : null}
    </div>
  );
}

function ClientPicker({
  clients,
  value,
  disabled,
  onSelect,
}: {
  clients: ClientOption[];
  value: ClientOption | null;
  disabled?: boolean;
  onSelect: (client: ClientOption) => void;
}) {
  const t = useTranslations("pos");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? clients.filter(
          (c) =>
            (c.name?.toLowerCase().includes(q) ?? false) ||
            c.phone.toLowerCase().includes(q),
        )
      : clients;
    return base.slice(0, 50);
  }, [clients, query]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            disabled={disabled}
            className="w-full justify-between font-normal"
          >
            <span className="flex items-center gap-2 truncate">
              <UserRound className="size-4 shrink-0 text-muted-foreground" />
              {value ? (
                <span className="truncate">
                  {value.name ?? value.phone}
                  <span className="text-muted-foreground"> · {value.phone}</span>
                </span>
              ) : (
                <span className="text-muted-foreground">{t("selectClient")}</span>
              )}
            </span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
          </Button>
        }
      />
      <PopoverContent className="w-(--anchor-width) p-0" align="start">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchClient")}
              className="ps-8"
            />
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {rows.length === 0 ? (
            <p className="p-3 text-center text-sm text-muted-foreground">
              {t("noClient")}
            </p>
          ) : (
            rows.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelect(c);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-accent"
              >
                <span className="truncate">
                  {c.name ?? c.phone}
                  <span className="text-muted-foreground" dir="ltr">
                    {" "}
                    · {c.phone}
                  </span>
                </span>
                {value?.id === c.id ? <Check className="size-4" /> : null}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CatalogPicker({
  treatments,
  products,
  locale,
  disabled,
  onAddProduct,
  onAddService,
}: {
  treatments: Treatment[];
  products: Product[];
  locale: Locale;
  disabled?: boolean;
  onAddProduct: (product: Product) => void;
  onAddService: (treatment: Treatment, unitPriceShekels: number) => void;
}) {
  const t = useTranslations("pos");
  const [query, setQuery] = useState("");

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return treatments;
    return treatments.filter((tr) =>
      tr[`name_${locale}`].toLowerCase().includes(q) ||
      tr.name_en.toLowerCase().includes(q),
    );
  }, [treatments, query, locale]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p[`name_${locale}`].toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q),
    );
  }, [products, query, locale]);

  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("addItem")}
            className="ps-8"
          />
        </div>
        <Tabs defaultValue="services">
          <TabsList className="w-full">
            <TabsTrigger value="services">{t("services")}</TabsTrigger>
            <TabsTrigger value="products">{t("products")}</TabsTrigger>
          </TabsList>
          <TabsContent value="services" className="pt-3">
            <div className="grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {filteredServices.map((tr) => (
                <ServiceButton
                  key={tr.id}
                  treatment={tr}
                  locale={locale}
                  disabled={disabled}
                  onAdd={onAddService}
                />
              ))}
            </div>
          </TabsContent>
          <TabsContent value="products" className="pt-3">
            <div className="grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onAddProduct(p)}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-start text-sm transition-colors hover:bg-accent disabled:opacity-50"
                >
                  <span className="truncate">{p[`name_${locale}`]}</span>
                  <Money agorot={p.price_agorot} locale={locale} />
                </button>
              ))}
              {filteredProducts.length === 0 ? (
                <p className="col-span-full p-3 text-center text-sm text-muted-foreground">
                  {t("products")} —
                </p>
              ) : null}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function ServiceButton({
  treatment,
  locale,
  disabled,
  onAdd,
}: {
  treatment: Treatment;
  locale: Locale;
  disabled?: boolean;
  onAdd: (treatment: Treatment, unitPriceShekels: number) => void;
}) {
  const t = useTranslations("pos");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-start text-sm transition-colors hover:bg-accent disabled:opacity-50"
          >
            <span className="truncate">{treatment[`name_${locale}`]}</span>
            <Plus className="size-4 shrink-0 text-muted-foreground" />
          </button>
        }
      />
      <PopoverContent align="start" className="w-64">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const num = Number.parseFloat(price);
            if (!Number.isFinite(num) || num < 0) return;
            onAdd(treatment, num);
            setPrice("");
            setOpen(false);
          }}
          className="grid gap-2"
        >
          <Label className="text-xs">{t("enterPrice")}</Label>
          <Input
            autoFocus
            type="number"
            min={0}
            step="0.01"
            dir="ltr"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
            required
          />
          <Button type="submit" size="sm">
            {t("addItem")}
          </Button>
          <p className="text-[0.7rem] text-muted-foreground">
            {treatment.price_range || tc("none")}
          </p>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function CartRow({
  item,
  locale,
  disabled,
  onQuantity,
  onUnitPrice,
  onLineDiscount,
  onRemove,
}: {
  item: SaleItem;
  locale: Locale;
  disabled?: boolean;
  onQuantity: (quantity: number) => void;
  onUnitPrice: (agorot: number) => void;
  onLineDiscount: (agorot: number) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("pos");
  const [unit, setUnit] = useState(String(agorotToShekels(item.unit_price_agorot)));
  const [disc, setDisc] = useState(String(agorotToShekels(item.line_discount_agorot)));

  useEffect(() => {
    setUnit(String(agorotToShekels(item.unit_price_agorot)));
    setDisc(String(agorotToShekels(item.line_discount_agorot)));
  }, [item.unit_price_agorot, item.line_discount_agorot]);

  return (
    <div className="rounded-lg border p-2.5 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{item.name_snapshot}</p>
          <Badge variant="outline" className="mt-0.5 text-[0.65rem]">
            {item.kind === "service" ? t("services") : t("products")}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={disabled}
          aria-label={t("lineTotal")}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="grid gap-1">
          <Label className="text-[0.7rem] text-muted-foreground">
            {t("quantity")}
          </Label>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={disabled || item.quantity <= 1}
              aria-label={t("quantity")}
              onClick={() => onQuantity(item.quantity - 1)}
            >
              <Minus />
            </Button>
            <span className="w-6 text-center tabular-nums" dir="ltr">
              {item.quantity}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={disabled}
              aria-label={t("quantity")}
              onClick={() => onQuantity(item.quantity + 1)}
            >
              <Plus />
            </Button>
          </div>
        </div>
        <div className="grid gap-1">
          <Label className="text-[0.7rem] text-muted-foreground">
            {t("unitPrice")}
          </Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            dir="ltr"
            className="h-8 text-end tabular-nums"
            value={unit}
            disabled={disabled}
            onChange={(e) => setUnit(e.target.value)}
            onBlur={() => {
              const num = Number.parseFloat(unit);
              if (Number.isFinite(num) && num >= 0) onUnitPrice(shekelsToAgorot(num));
            }}
          />
        </div>
        <div className="grid gap-1">
          <Label className="text-[0.7rem] text-muted-foreground">
            {t("lineDiscount")}
          </Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            dir="ltr"
            className="h-8 text-end tabular-nums"
            value={disc}
            disabled={disabled}
            onChange={(e) => setDisc(e.target.value)}
            onBlur={() => {
              const num = Number.parseFloat(disc);
              onLineDiscount(
                Number.isFinite(num) && num > 0 ? shekelsToAgorot(num) : 0,
              );
            }}
          />
        </div>
        <div className="grid gap-1">
          <Label className="text-[0.7rem] text-muted-foreground">
            {t("lineTotal")}
          </Label>
          <div className="flex h-8 items-center justify-end font-medium">
            <Money agorot={item.line_total_agorot} locale={locale} />
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckoutDialog({
  open,
  onOpenChange,
  total,
  locale,
  onComplete,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  locale: Locale;
  onComplete: (payment: {
    method: PaymentMethod;
    amountAgorot: number;
    reference?: string | null;
    cardLast4?: string | null;
    checkNumber?: string | null;
  }) => void;
  pending: boolean;
}) {
  const t = useTranslations("pos");
  const tc = useTranslations("common");

  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [cardLast4, setCardLast4] = useState("");
  const [checkNumber, setCheckNumber] = useState("");

  useEffect(() => {
    if (open) {
      setAmount(String(agorotToShekels(total)));
      setMethod("cash");
      setReference("");
      setCardLast4("");
      setCheckNumber("");
    }
  }, [open, total]);

  const methodLabels: Record<PaymentMethod, string> = {
    cash: t("method.cash"),
    bank_transfer: t("method.bank_transfer"),
    check: t("method.check"),
    card: t("method.card"),
    bit: t("method.bit"),
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number.parseFloat(amount);
    const amountAgorot = Number.isFinite(num) && num >= 0 ? shekelsToAgorot(num) : total;
    onComplete({
      method,
      amountAgorot,
      reference: reference.trim() || null,
      cardLast4: cardLast4.trim() || null,
      checkNumber: checkNumber.trim() || null,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("checkout")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="flex items-center justify-between rounded-lg bg-accent/60 px-3 py-2">
            <span className="text-sm text-muted-foreground">{t("total")}</span>
            <Money agorot={total} locale={locale} strong />
          </div>

          <div className="grid gap-2">
            <Label>{t("paymentMethod")}</Label>
            <Select
              value={method}
              onValueChange={(v) => v && setMethod(v as PaymentMethod)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {methodLabels[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {method === "check" ? (
            <div className="grid gap-2">
              <Label>{t("checkNumber")}</Label>
              <Input
                dir="ltr"
                value={checkNumber}
                onChange={(e) => setCheckNumber(e.target.value)}
              />
            </div>
          ) : null}
          {method === "card" ? (
            <>
              <div className="grid gap-2">
                <Label>{t("cardLast4")}</Label>
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={4}
                  value={cardLast4}
                  onChange={(e) => setCardLast4(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label>{t("reference")}</Label>
                <Input
                  dir="ltr"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
            </>
          ) : null}
          {method === "bit" || method === "bank_transfer" ? (
            <div className="grid gap-2">
              <Label>{t("reference")}</Label>
              <Input
                dir="ltr"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          ) : null}

          <div className="grid gap-2">
            <Label>{t("amount")}</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              dir="ltr"
              className="text-end tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              {tc("cancel")}
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? tc("saving") : t("completeSale")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  strong,
  children,
}: {
  label: string;
  strong?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={cn(
          "text-muted-foreground",
          strong && "font-semibold text-foreground",
        )}
      >
        {label}
      </span>
      {children}
    </div>
  );
}

function Money({
  agorot,
  locale,
  strong,
}: {
  agorot: number;
  locale: Locale;
  strong?: boolean;
}) {
  return (
    <span
      dir="ltr"
      className={cn("tabular-nums", strong && "text-base font-semibold")}
    >
      {formatAgorot(agorot, locale)}
    </span>
  );
}
