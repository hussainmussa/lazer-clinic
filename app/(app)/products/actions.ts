"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";

export interface ActionResult {
  error?: string;
  id?: string;
}

export interface ProductInput {
  sku?: string | null;
  name_en: string;
  name_he: string;
  name_ar: string;
  description?: string | null;
  /** Integer agorot — the dialog converts shekels → agorot before calling. */
  price_agorot: number;
  active: boolean;
}

/** UI gate mirrors the DB RLS policy; RLS remains the real enforcement. */
async function canWriteProducts(): Promise<boolean> {
  const staff = await getSessionStaff();
  return !!staff && can(staff.role, "products", "write");
}

function normalize(input: ProductInput) {
  return {
    sku: input.sku?.trim() || null,
    name_en: input.name_en.trim(),
    name_he: input.name_he.trim(),
    name_ar: input.name_ar.trim(),
    description: input.description?.trim() || null,
    price_agorot: Math.max(0, Math.round(input.price_agorot)),
    active: input.active,
  };
}

export async function createProduct(
  input: ProductInput,
): Promise<ActionResult> {
  if (!(await canWriteProducts())) return { error: "forbidden" };

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("products")
    .insert(normalize(input))
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath("/pos");
  return { id: data.id };
}

export async function updateProduct(
  id: string,
  input: ProductInput,
): Promise<ActionResult> {
  if (!(await canWriteProducts())) return { error: "forbidden" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("products")
    .update({ ...normalize(input), updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath("/pos");
  return { id };
}

export async function toggleProductActive(
  id: string,
  active: boolean,
): Promise<ActionResult> {
  if (!(await canWriteProducts())) return { error: "forbidden" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("products")
    .update({ active, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath("/pos");
  return { id };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  if (!(await canWriteProducts())) return { error: "forbidden" };

  const supabase = createAdminClient();
  const { error } = await supabase.from("products").delete().eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath("/pos");
  return { id };
}
