"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";

export interface ActionResult {
  error?: string;
  id?: string;
}

export interface TreatmentInput {
  name_en: string;
  name_he: string;
  name_ar: string;
  description: string;
  duration_min: number;
  price_range?: string | null;
  ideal_for: string;
  contraindications: string;
  prep_instructions?: string | null;
  active: boolean;
}

/** UI gate mirrors the DB RLS policy; RLS remains the real enforcement. */
async function canWriteTreatments(): Promise<boolean> {
  const staff = await getSessionStaff();
  return !!staff && can(staff.role, "treatments", "write");
}

/** URL-safe slug from the English name plus a short suffix for uniqueness. */
function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "treatment"}-${suffix}`;
}

export async function createTreatment(
  input: TreatmentInput,
): Promise<ActionResult> {
  if (!(await canWriteTreatments())) return { error: "forbidden" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("treatments")
    .insert({ ...input, slug: slugify(input.name_en) })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/treatments");
  return { id: data.id };
}

export async function updateTreatment(
  id: string,
  input: TreatmentInput,
): Promise<ActionResult> {
  if (!(await canWriteTreatments())) return { error: "forbidden" };

  // slug is intentionally left untouched on update so existing references hold.
  const supabase = await createClient();
  const { error } = await supabase.from("treatments").update(input).eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/treatments");
  return { id };
}

export async function toggleTreatmentActive(
  id: string,
  active: boolean,
): Promise<ActionResult> {
  if (!(await canWriteTreatments())) return { error: "forbidden" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("treatments")
    .update({ active })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/treatments");
  return { id };
}

export async function deleteTreatment(id: string): Promise<ActionResult> {
  if (!(await canWriteTreatments())) return { error: "forbidden" };

  const supabase = await createClient();
  const { error } = await supabase.from("treatments").delete().eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/treatments");
  return { id };
}
