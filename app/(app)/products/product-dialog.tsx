"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { agorotToShekels, shekelsToAgorot } from "@/lib/money";
import { createProduct, updateProduct } from "./actions";
import type { Product } from "@/types/database";

export function ProductDialog({
  open,
  product,
  onOpenChange,
}: {
  open: boolean;
  product: Product | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("products");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [nameEn, setNameEn] = useState("");
  const [nameHe, setNameHe] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    setNameEn(product?.name_en ?? "");
    setNameHe(product?.name_he ?? "");
    setNameAr(product?.name_ar ?? "");
    setSku(product?.sku ?? "");
    setDescription(product?.description ?? "");
    setPrice(product ? String(agorotToShekels(product.price_agorot)) : "");
    setActive(product?.active ?? true);
  }, [open, product]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nameEn.trim() || !nameHe.trim() || !nameAr.trim()) return;
    const priceNum = Number.parseFloat(price);
    if (!Number.isFinite(priceNum) || priceNum < 0) return;

    const input = {
      sku: sku.trim() || null,
      name_en: nameEn.trim(),
      name_he: nameHe.trim(),
      name_ar: nameAr.trim(),
      description: description.trim() || null,
      price_agorot: shekelsToAgorot(priceNum),
      active,
    };

    startTransition(async () => {
      const result = product
        ? await updateProduct(product.id, input)
        : await createProduct(input);

      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("saved"));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {product ? t("editProduct") : t("addProduct")}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label={t("nameEn")}>
              <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
            </Field>
            <Field label={t("nameHe")}>
              <Input dir="rtl" value={nameHe} onChange={(e) => setNameHe(e.target.value)} required />
            </Field>
            <Field label={t("nameAr")}>
              <Input dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} required />
            </Field>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t("price")}>
              <Input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                dir="ltr"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                required
              />
            </Field>
            <Field label={t("sku")} optional optionalLabel={tc("optional")}>
              <Input dir="ltr" value={sku} onChange={(e) => setSku(e.target.value)} />
            </Field>
          </div>

          <Field label={t("description")} optional optionalLabel={tc("optional")}>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </Field>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="product-active">{t("active")}</Label>
              <p className="text-xs text-muted-foreground">{t("activeHint")}</p>
            </div>
            <Switch
              id="product-active"
              checked={active}
              onCheckedChange={setActive}
            />
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              {tc("cancel")}
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? tc("saving") : tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  optional,
  optionalLabel,
  children,
}: {
  label: string;
  optional?: boolean;
  optionalLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label>
        {label}
        {optional ? (
          <span className="text-xs font-normal text-muted-foreground">
            ({optionalLabel})
          </span>
        ) : null}
      </Label>
      {children}
    </div>
  );
}
