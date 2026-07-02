"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";

// Per-session treatment notes. The session_notes table has RLS ON with NO
// policies, so it is only reachable via the service-role (admin) client — the
// same pattern as time_entries. Writes are gated here in code: only staff who
// can write treatments (clinician / admin) may create, edit or delete a note.

export interface ActionResult {
  error?: string;
  id?: string;
}

export interface SessionNoteInput {
  appointment_id?: string | null;
  treatment_id?: string | null;
  session_date?: string | null;
  note?: string | null;
  area_treated?: string | null;
  device_settings?: string | null;
  skin_reaction?: string | null;
  aftercare?: string | null;
  next_guidance?: string | null;
}

function clean(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}

/**
 * Creates or updates the session note for an appointment (one note per
 * appointment). If no appointment is linked, always inserts a fresh note.
 */
export async function upsertSessionNote(
  clientId: string,
  input: SessionNoteInput,
): Promise<ActionResult> {
  const staff = await getSessionStaff();
  if (!staff || !staff.active || !can(staff.role, "treatments", "write")) {
    return { error: "forbidden" };
  }

  const fields = {
    treatment_id: input.treatment_id || null,
    session_date: input.session_date || undefined,
    note: clean(input.note),
    area_treated: clean(input.area_treated),
    device_settings: clean(input.device_settings),
    skin_reaction: clean(input.skin_reaction),
    aftercare: clean(input.aftercare),
    next_guidance: clean(input.next_guidance),
  };

  // Require at least one populated field so we don't store empty rows.
  const hasContent = [
    fields.note,
    fields.area_treated,
    fields.device_settings,
    fields.skin_reaction,
    fields.aftercare,
    fields.next_guidance,
  ].some(Boolean);
  if (!hasContent) return { error: "empty" };

  const db = createAdminClient();
  const appointmentId = input.appointment_id || null;

  if (appointmentId) {
    // Update in place if a note already exists for this appointment.
    const { data: existing } = await db
      .from("session_notes")
      .select("id")
      .eq("appointment_id", appointmentId)
      .maybeSingle();

    if (existing) {
      const { error } = await db
        .from("session_notes")
        .update(fields)
        .eq("id", existing.id);
      if (error) return { error: error.message };
      revalidatePath(`/clients/${clientId}`);
      return { id: existing.id };
    }
  }

  const { data, error } = await db
    .from("session_notes")
    .insert({
      client_id: clientId,
      appointment_id: appointmentId,
      created_by: staff.id,
      ...fields,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath(`/clients/${clientId}`);
  return { id: data.id };
}

export async function deleteSessionNote(
  id: string,
  clientId: string,
): Promise<ActionResult> {
  const staff = await getSessionStaff();
  if (!staff || !staff.active || !can(staff.role, "treatments", "write")) {
    return { error: "forbidden" };
  }

  const db = createAdminClient();
  const { error } = await db.from("session_notes").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/clients/${clientId}`);
  return { id };
}
