"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { translateTreatmentFields } from "@/lib/translate";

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

/**
 * Expand the admin's single-language text fields into all three languages via
 * auto-translation, producing the full DB row (base EN columns + _he/_ar). The
 * admin types each field in whatever language they like; the model detects it
 * and fills the rest. Translation failure degrades gracefully (see lib/translate).
 */
async function withTranslations(input: TreatmentInput) {
  const triples = await translateTreatmentFields({
    description: input.description,
    ideal_for: input.ideal_for,
    contraindications: input.contraindications,
    prep_instructions: input.prep_instructions ?? "",
  });
  const pick = (field: string, lang: "en" | "he" | "ar") =>
    triples[field]?.[lang]?.trim() || null;

  return {
    name_en: input.name_en,
    name_he: input.name_he,
    name_ar: input.name_ar,
    duration_min: input.duration_min,
    price_range: input.price_range ?? null,
    active: input.active,
    description: pick("description", "en") ?? "",
    description_he: pick("description", "he"),
    description_ar: pick("description", "ar"),
    ideal_for: pick("ideal_for", "en") ?? "",
    ideal_for_he: pick("ideal_for", "he"),
    ideal_for_ar: pick("ideal_for", "ar"),
    contraindications: pick("contraindications", "en") ?? "",
    contraindications_he: pick("contraindications", "he"),
    contraindications_ar: pick("contraindications", "ar"),
    prep_instructions: pick("prep_instructions", "en"),
    prep_instructions_he: pick("prep_instructions", "he"),
    prep_instructions_ar: pick("prep_instructions", "ar"),
  };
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
  const row = await withTranslations(input);
  const { data, error } = await supabase
    .from("treatments")
    .insert({ ...row, slug: slugify(input.name_en) })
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
  const row = await withTranslations(input);
  const { error } = await supabase.from("treatments").update(row).eq("id", id);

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
