"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ClientStatus, Locale } from "@/types/database";

export interface ActionResult {
  error?: string;
  id?: string;
}

export async function createClientRecord(input: {
  name: string;
  phone: string;
  status: ClientStatus;
  preferred_language?: Locale | null;
  fitzpatrick_type?: string | null;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .insert({
      name: input.name || null,
      phone: input.phone,
      status: input.status,
      preferred_language: input.preferred_language ?? null,
      fitzpatrick_type: input.fitzpatrick_type || null,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/clients");
  return { id: data.id };
}

export async function updateClientProfile(
  id: string,
  input: {
    name: string;
    phone: string;
    status: ClientStatus;
    preferred_language?: Locale | null;
    fitzpatrick_type?: string | null;
  },
): Promise<ActionResult> {
  // Note: `notes` is intentionally not touched here — it's an append-only log
  // owned by addClientNote. Writing it from the profile editor would clobber it.
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .update({
      name: input.name || null,
      phone: input.phone,
      status: input.status,
      preferred_language: input.preferred_language ?? null,
      fitzpatrick_type: input.fitzpatrick_type || null,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath(`/clients/${id}`);
  revalidatePath("/clients");
  return { id };
}

/** Appends a timestamped line to the client's free-text notes field. */
export async function addClientNote(
  id: string,
  note: string,
): Promise<ActionResult> {
  const trimmed = note.trim();
  if (!trimmed) return { error: "empty" };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("clients")
    .select("notes")
    .eq("id", id)
    .single();

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const line = `[${stamp}] ${trimmed}`;
  const next = existing?.notes ? `${existing.notes}\n${line}` : line;

  const { error } = await supabase
    .from("clients")
    .update({ notes: next })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath(`/clients/${id}`);
  return { id };
}
