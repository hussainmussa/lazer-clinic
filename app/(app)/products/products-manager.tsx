"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { formatAgorot } from "@/lib/money";
import { toggleProductActive } from "./actions";
import { ProductDialog } from "./product-dialog";
import { DeleteProductDialog } from "./delete-product-dialog";
import type { Locale, Product } from "@/types/database";

export function ProductsManager({
  products,
  canWrite,
}: {
  products: Product[];
  canWrite: boolean;
}) {
  const t = useTranslations("products");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;

  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ product: Product | null } | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name_en.toLowerCase().includes(q) ||
        p.name_he.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        (p.sku?.toLowerCase().includes(q) ?? false),
    );
  }, [products, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="ps-8"
            aria-label={tc("search")}
          />
        </div>
        {canWrite ? (
          <Button onClick={() => setDialog({ product: null })}>
            <Plus />
            {t("addProduct")}
          </Button>
        ) : null}
      </div>

      {products.length === 0 ? (
        <EmptyState icon={Package} title={t("empty")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Search} title={t("emptySearch")} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((p) => (
            <Card
              key={p.id}
              className={cn(
                "group/product transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
                !p.active && "opacity-70",
              )}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <span
                    dir="ltr"
                    className="text-lg font-semibold tabular-nums text-foreground"
                  >
                    {formatAgorot(p.price_agorot, locale)}
                  </span>
                  {!p.active ? (
                    <Badge variant="outline" className="text-muted-foreground">
                      {t("inactive")}
                    </Badge>
                  ) : null}
                </div>
                <CardTitle className="text-base leading-snug">
                  {p[`name_${locale}`]}
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-3">
                {p.sku ? (
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                    {t("sku")}: {p.sku}
                  </span>
                ) : null}
                {p.description ? (
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {p.description}
                  </p>
                ) : null}
              </CardContent>

              {canWrite ? (
                <CardFooter className="justify-between">
                  <ActiveToggle id={p.id} active={p.active} />
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("editProduct")}
                      onClick={() => setDialog({ product: p })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("deleteProduct")}
                      onClick={() => setDeleting(p)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </CardFooter>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      {canWrite ? (
        <>
          <ProductDialog
            open={dialog !== null}
            product={dialog?.product ?? null}
            onOpenChange={(next) => {
              if (!next) setDialog(null);
            }}
          />
          <DeleteProductDialog
            product={deleting}
            onOpenChange={(next) => {
              if (!next) setDeleting(null);
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function ActiveToggle({ id, active }: { id: string; active: boolean }) {
  const t = useTranslations("products");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
      <Switch
        checked={active}
        disabled={pending}
        aria-label={t("active")}
        onCheckedChange={(checked) => {
          startTransition(async () => {
            const result = await toggleProductActive(id, checked);
            if (result.error) {
              toast.error(result.error);
              return;
            }
            router.refresh();
          });
        }}
      />
      {active ? t("active") : t("inactive")}
    </label>
  );
}
