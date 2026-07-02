import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { getClinicInfo } from "@/lib/clinic";
import { formatDate } from "@/lib/format";
import { formatAgorot } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { PrintButton } from "./print-button";
import { VoidSaleControl } from "./void-sale-control";
import type {
  Client,
  Locale,
  Payment,
  Sale,
  SaleItem,
  Staff,
} from "@/types/database";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const dynamic = "force-dynamic";

// Print CSS: hide everything except the receipt card so window.print() yields a
// clean page (no sidebar / nav) without a PDF library.
const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #pos-receipt, #pos-receipt * { visibility: visible !important; }
  #pos-receipt { position: absolute; inset: 0; margin: 0; box-shadow: none !important; }
}
`;

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("pos");
  const locale = (await getLocale()) as Locale;
  const clinic = getClinicInfo();

  const supabase = createAdminClient();
  const { data: sale } = await supabase
    .from("sales")
    .select("*")
    .eq("id", id)
    .maybeSingle<Sale>();

  if (!sale) notFound();
  // Only completed or voided sales have a real receipt; drafts don't.
  if (sale.status === "draft") notFound();

  const [{ data: items }, { data: payment }, { data: client }, { data: staff }] =
    await Promise.all([
      supabase
        .from("sale_items")
        .select("*")
        .eq("sale_id", id)
        .order("created_at", { ascending: true })
        .returns<SaleItem[]>(),
      supabase
        .from("payments")
        .select("*")
        .eq("sale_id", id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle<Payment>(),
      supabase
        .from("clients")
        .select("id, name, phone")
        .eq("id", sale.client_id)
        .maybeSingle<Pick<Client, "id" | "name" | "phone">>(),
      sale.staff_id
        ? supabase
            .from("staff")
            .select("id, full_name")
            .eq("id", sale.staff_id)
            .maybeSingle<Pick<Staff, "id" | "full_name">>()
        : Promise.resolve({ data: null }),
    ]);

  const isVoid = sale.status === "void";
  const receiptDate = sale.completed_at ?? sale.created_at;

  const viewer = await getSessionStaff();
  const canVoid = viewer?.role === "admin" && sale.status === "completed";

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Button variant="ghost" size="sm" render={<Link href="/pos" />}>
          <ChevronLeft />
          {t("title")}
        </Button>
        <div className="flex items-center gap-2">
          {canVoid ? <VoidSaleControl saleId={sale.id} /> : null}
          <PrintButton />
        </div>
      </div>

      <style>{PRINT_CSS}</style>

      <div
        id="pos-receipt"
        className="rounded-xl bg-card p-6 text-sm text-card-foreground ring-1 ring-foreground/10"
      >
        {isVoid ? (
          <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-base font-bold uppercase tracking-wide text-destructive">
            {t("voided")}
            {sale.void_reason ? (
              <p className="mt-1 text-xs font-normal normal-case">
                {sale.void_reason}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Clinic header */}
        <div className="text-center">
          <h2 className="font-heading text-xl font-bold">{clinic.name}</h2>
          {clinic.address ? (
            <p className="text-xs text-muted-foreground">{clinic.address}</p>
          ) : null}
          {clinic.phone ? (
            <p className="text-xs text-muted-foreground" dir="ltr">
              {clinic.phone}
            </p>
          ) : null}
        </div>

        <div className="my-4 border-t border-dashed" />

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {t("receiptNumber")}:{" "}
            <span className="font-medium text-foreground tabular-nums" dir="ltr">
              {sale.receipt_number ?? "—"}
            </span>
          </span>
          <span>
            {t("date")}: {formatDate(receiptDate, locale)}
          </span>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          {t("client")}:{" "}
          <span className="text-foreground">
            {client?.name ?? client?.phone ?? "—"}
          </span>
          {client?.phone ? (
            <span dir="ltr" className="text-muted-foreground">
              {" "}
              · {client.phone}
            </span>
          ) : null}
        </div>

        <div className="my-4 border-t border-dashed" />

        {/* Line items */}
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="pb-1 text-start font-medium">{t("addItem")}</th>
              <th className="pb-1 text-center font-medium">{t("quantity")}</th>
              <th className="pb-1 text-end font-medium">{t("unitPrice")}</th>
              <th className="pb-1 text-end font-medium">{t("lineTotal")}</th>
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map((item) => (
              <tr key={item.id} className="border-t">
                <td className="py-1.5">{item.name_snapshot}</td>
                <td className="py-1.5 text-center tabular-nums" dir="ltr">
                  {item.quantity}
                </td>
                <td className="py-1.5 text-end">
                  <Amount agorot={item.unit_price_agorot} locale={locale} />
                </td>
                <td className="py-1.5 text-end">
                  <Amount agorot={item.line_total_agorot} locale={locale} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="my-4 border-t border-dashed" />

        {/* Totals */}
        <div className="space-y-1">
          <TotalRow label={t("subtotal")}>
            <Amount agorot={sale.subtotal_agorot} locale={locale} />
          </TotalRow>
          {sale.discount_agorot > 0 ? (
            <TotalRow label={t("discount")}>
              <Amount agorot={-sale.discount_agorot} locale={locale} />
            </TotalRow>
          ) : null}
          <TotalRow label={t("total")} strong>
            <Amount agorot={sale.total_agorot} locale={locale} strong />
          </TotalRow>
        </div>

        {payment ? (
          <>
            <div className="my-4 border-t border-dashed" />
            <div className="text-xs text-muted-foreground">
              {t("paidWith")}:{" "}
              <span className="text-foreground">{t(`method.${payment.method}`)}</span>
              {payment.card_last4 ? (
                <span dir="ltr"> · **** {payment.card_last4}</span>
              ) : null}
              {payment.check_number ? (
                <span dir="ltr"> · {payment.check_number}</span>
              ) : null}
              {payment.reference ? <span dir="ltr"> · {payment.reference}</span> : null}
            </div>
          </>
        ) : null}

        <div className="my-4 border-t border-dashed" />

        <div className="text-center text-xs text-muted-foreground">
          {staff ? <p>{t("soldBy", { name: staff.full_name })}</p> : null}
          <p className="mt-1 font-medium text-foreground">{t("thankYou")}</p>
        </div>
      </div>
    </div>
  );
}

function TotalRow({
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
      <span className={strong ? "font-semibold" : "text-muted-foreground"}>
        {label}
      </span>
      {children}
    </div>
  );
}

function Amount({
  agorot,
  locale,
  strong,
}: {
  agorot: number;
  locale: Locale;
  strong?: boolean;
}) {
  return (
    <span dir="ltr" className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>
      {formatAgorot(agorot, locale)}
    </span>
  );
}
