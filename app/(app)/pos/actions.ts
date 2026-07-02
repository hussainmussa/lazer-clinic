"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";
import type {
  Appointment,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  SaleStatus,
  Treatment,
} from "@/types/database";

export interface ActionResult {
  error?: string;
  id?: string;
}

/** Discriminated line-item input from the terminal. */
export type AddItemInput =
  | { kind: "product"; productId: string; quantity?: number }
  | {
      kind: "service";
      treatmentId: string;
      /** Services have only free-text price_range, so the staff enters this. */
      unitPriceAgorot: number;
      quantity?: number;
    };

export interface UpdateItemInput {
  quantity?: number;
  unitPriceAgorot?: number;
  lineDiscountAgorot?: number;
}

export interface PaymentInput {
  method: PaymentMethod;
  amountAgorot: number;
  reference?: string | null;
  cardLast4?: string | null;
  checkNumber?: string | null;
}

/** Returns the active staff row if it may write sales, else null. */
async function saleWriter() {
  const staff = await getSessionStaff();
  if (!staff || !staff.active) return null;
  if (!can(staff.role, "sales", "write")) return null;
  return staff;
}

const clamp0 = (n: number) => Math.max(0, Math.round(n));

/**
 * Recompute a sale's subtotal (sum of line totals) and grand total from the
 * live items, clamping the order discount so the total never goes negative.
 * Always run server-side after any item/discount change — never trust totals
 * sent by the client.
 */
async function recomputeSaleTotals(
  supabase: ReturnType<typeof createAdminClient>,
  saleId: string,
): Promise<void> {
  const [{ data: items }, { data: sale }] = await Promise.all([
    supabase
      .from("sale_items")
      .select("line_total_agorot")
      .eq("sale_id", saleId)
      .returns<Pick<SaleItem, "line_total_agorot">[]>(),
    supabase
      .from("sales")
      .select("discount_agorot")
      .eq("id", saleId)
      .single<Pick<Sale, "discount_agorot">>(),
  ]);

  const subtotal = (items ?? []).reduce(
    (sum, it) => sum + it.line_total_agorot,
    0,
  );
  const discount = Math.min(clamp0(sale?.discount_agorot ?? 0), subtotal);
  const total = Math.max(0, subtotal - discount);

  await supabase
    .from("sales")
    .update({
      subtotal_agorot: subtotal,
      discount_agorot: discount,
      total_agorot: total,
    })
    .eq("id", saleId);
}

/** Ensures the sale exists and is still an editable draft. */
async function loadDraft(
  supabase: ReturnType<typeof createAdminClient>,
  saleId: string,
): Promise<Sale | null> {
  const { data } = await supabase
    .from("sales")
    .select("*")
    .eq("id", saleId)
    .maybeSingle<Sale>();
  if (!data || data.status !== "draft") return null;
  return data;
}

export interface SaleView {
  id: string;
  status: SaleStatus;
  subtotal_agorot: number;
  discount_agorot: number;
  total_agorot: number;
  items: SaleItem[];
}

/** Server-authoritative snapshot of a sale + its items, used to re-sync the UI. */
export async function getSale(saleId: string): Promise<SaleView | null> {
  const staff = await saleWriter();
  if (!staff) return null;

  const supabase = createAdminClient();
  const [{ data: sale }, { data: items }] = await Promise.all([
    supabase
      .from("sales")
      .select("id, status, subtotal_agorot, discount_agorot, total_agorot")
      .eq("id", saleId)
      .maybeSingle<
        Pick<
          Sale,
          "id" | "status" | "subtotal_agorot" | "discount_agorot" | "total_agorot"
        >
      >(),
    supabase
      .from("sale_items")
      .select("*")
      .eq("sale_id", saleId)
      .order("created_at", { ascending: true })
      .returns<SaleItem[]>(),
  ]);
  if (!sale) return null;
  return { ...sale, items: items ?? [] };
}

export interface ClientAppointmentOption {
  id: string;
  scheduled_at: string;
}

/** A client's recent/upcoming appointments, for the optional POS link. */
export async function listClientAppointments(
  clientId: string,
): Promise<ClientAppointmentOption[]> {
  const staff = await saleWriter();
  if (!staff) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("id, scheduled_at")
    .eq("client_id", clientId)
    .order("scheduled_at", { ascending: false })
    .limit(10)
    .returns<Pick<Appointment, "id" | "scheduled_at">[]>();
  return data ?? [];
}

export async function createDraftSale(input: {
  clientId: string;
  appointmentId?: string | null;
}): Promise<ActionResult> {
  const staff = await saleWriter();
  if (!staff) return { error: "forbidden" };

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("sales")
    .insert({
      client_id: input.clientId,
      appointment_id: input.appointmentId ?? null,
      staff_id: staff.id,
      status: "draft",
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  return { id: data.id };
}

export async function addSaleItem(
  saleId: string,
  input: AddItemInput,
): Promise<ActionResult> {
  const staff = await saleWriter();
  if (!staff) return { error: "forbidden" };

  const supabase = createAdminClient();
  const draft = await loadDraft(supabase, saleId);
  if (!draft) return { error: "sale_not_editable" };

  const quantity = Math.max(1, Math.round(input.quantity ?? 1));

  let row: {
    kind: "product" | "service";
    product_id: string | null;
    treatment_id: string | null;
    name_snapshot: string;
    unit_price_agorot: number;
  };

  if (input.kind === "product") {
    const { data: product } = await supabase
      .from("products")
      .select("id, name_en, price_agorot")
      .eq("id", input.productId)
      .maybeSingle<Pick<Product, "id" | "name_en" | "price_agorot">>();
    if (!product) return { error: "product_not_found" };
    row = {
      kind: "product",
      product_id: product.id,
      treatment_id: null,
      name_snapshot: product.name_en,
      unit_price_agorot: clamp0(product.price_agorot),
    };
  } else {
    const { data: treatment } = await supabase
      .from("treatments")
      .select("id, name_en")
      .eq("id", input.treatmentId)
      .maybeSingle<Pick<Treatment, "id" | "name_en">>();
    if (!treatment) return { error: "treatment_not_found" };
    row = {
      kind: "service",
      product_id: null,
      treatment_id: treatment.id,
      name_snapshot: treatment.name_en,
      unit_price_agorot: clamp0(input.unitPriceAgorot),
    };
  }

  const lineTotal = Math.max(0, quantity * row.unit_price_agorot);

  const { data, error } = await supabase
    .from("sale_items")
    .insert({
      sale_id: saleId,
      kind: row.kind,
      product_id: row.product_id,
      treatment_id: row.treatment_id,
      name_snapshot: row.name_snapshot,
      quantity,
      unit_price_agorot: row.unit_price_agorot,
      line_discount_agorot: 0,
      line_total_agorot: lineTotal,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  await recomputeSaleTotals(supabase, saleId);
  revalidatePath("/pos");
  return { id: data.id };
}

export async function updateSaleItem(
  saleId: string,
  itemId: string,
  patch: UpdateItemInput,
): Promise<ActionResult> {
  const staff = await saleWriter();
  if (!staff) return { error: "forbidden" };

  const supabase = createAdminClient();
  const draft = await loadDraft(supabase, saleId);
  if (!draft) return { error: "sale_not_editable" };

  const { data: item } = await supabase
    .from("sale_items")
    .select("*")
    .eq("id", itemId)
    .eq("sale_id", saleId)
    .maybeSingle<SaleItem>();
  if (!item) return { error: "item_not_found" };

  const quantity =
    patch.quantity !== undefined
      ? Math.max(1, Math.round(patch.quantity))
      : item.quantity;
  const unitPrice =
    patch.unitPriceAgorot !== undefined
      ? clamp0(patch.unitPriceAgorot)
      : item.unit_price_agorot;
  const gross = quantity * unitPrice;
  const lineDiscount = Math.min(
    patch.lineDiscountAgorot !== undefined
      ? clamp0(patch.lineDiscountAgorot)
      : item.line_discount_agorot,
    gross,
  );
  const lineTotal = Math.max(0, gross - lineDiscount);

  const { error } = await supabase
    .from("sale_items")
    .update({
      quantity,
      unit_price_agorot: unitPrice,
      line_discount_agorot: lineDiscount,
      line_total_agorot: lineTotal,
    })
    .eq("id", itemId);

  if (error) return { error: error.message };
  await recomputeSaleTotals(supabase, saleId);
  revalidatePath("/pos");
  return { id: itemId };
}

export async function removeSaleItem(
  saleId: string,
  itemId: string,
): Promise<ActionResult> {
  const staff = await saleWriter();
  if (!staff) return { error: "forbidden" };

  const supabase = createAdminClient();
  const draft = await loadDraft(supabase, saleId);
  if (!draft) return { error: "sale_not_editable" };

  const { error } = await supabase
    .from("sale_items")
    .delete()
    .eq("id", itemId)
    .eq("sale_id", saleId);

  if (error) return { error: error.message };
  await recomputeSaleTotals(supabase, saleId);
  revalidatePath("/pos");
  return { id: itemId };
}

export async function setOrderDiscount(
  saleId: string,
  discountAgorot: number,
): Promise<ActionResult> {
  const staff = await saleWriter();
  if (!staff) return { error: "forbidden" };

  const supabase = createAdminClient();
  const draft = await loadDraft(supabase, saleId);
  if (!draft) return { error: "sale_not_editable" };

  const { error } = await supabase
    .from("sales")
    .update({ discount_agorot: clamp0(discountAgorot) })
    .eq("id", saleId);

  if (error) return { error: error.message };
  // recompute clamps the discount to the subtotal so the total stays >= 0.
  await recomputeSaleTotals(supabase, saleId);
  revalidatePath("/pos");
  return { id: saleId };
}

export async function completeSale(
  saleId: string,
  payment: PaymentInput,
): Promise<ActionResult> {
  const staff = await saleWriter();
  if (!staff) return { error: "forbidden" };

  const supabase = createAdminClient();

  // Reload server-side and recompute before deciding — never trust the client.
  const draft = await loadDraft(supabase, saleId);
  if (!draft) return { error: "sale_not_editable" };

  const { count } = await supabase
    .from("sale_items")
    .select("id", { count: "exact", head: true })
    .eq("sale_id", saleId);
  if (!count) return { error: "empty_cart" };

  await recomputeSaleTotals(supabase, saleId);
  const { data: fresh } = await supabase
    .from("sales")
    .select("total_agorot")
    .eq("id", saleId)
    .single<Pick<Sale, "total_agorot">>();
  const total = fresh?.total_agorot ?? draft.total_agorot;

  // Assign the next sequential receipt number via the SQL sequence.
  const { data: rn, error: rnError } = await supabase.rpc(
    "next_receipt_number",
  );
  if (rnError) return { error: rnError.message };

  const { error: payError } = await supabase.from("payments").insert({
    sale_id: saleId,
    method: payment.method,
    amount_agorot: clamp0(payment.amountAgorot || total),
    reference: payment.reference?.trim() || null,
    card_last4: payment.cardLast4?.trim() || null,
    check_number: payment.checkNumber?.trim() || null,
  });
  if (payError) return { error: payError.message };

  const { error } = await supabase
    .from("sales")
    .update({
      status: "completed",
      receipt_number: rn as number,
      staff_id: staff.id,
      completed_at: new Date().toISOString(),
    })
    .eq("id", saleId)
    .eq("status", "draft"); // guard against a concurrent completion
  if (error) return { error: error.message };

  revalidatePath("/pos");
  return { id: saleId };
}

export async function voidSale(
  saleId: string,
  reason: string,
): Promise<ActionResult> {
  const staff = await getSessionStaff();
  // Voiding / refunding is admin-only, enforced here regardless of UI.
  if (!staff || !staff.active || staff.role !== "admin") {
    return { error: "forbidden" };
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("sales")
    .update({
      status: "void",
      voided_at: new Date().toISOString(),
      void_reason: reason.trim() || null,
    })
    .eq("id", saleId);

  if (error) return { error: error.message };
  revalidatePath("/pos");
  revalidatePath(`/pos/receipt/${saleId}`);
  return { id: saleId };
}
