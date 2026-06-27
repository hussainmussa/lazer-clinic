"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import type { AppointmentStatus } from "@/types/database";

export interface ActionResult {
  error?: string;
  id?: string;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
): Promise<ActionResult> {
  const supabase = await createClient();

  // Record who cancelled (and when) so the Cancelled tab can show it; clear it
  // again if the appointment is moved back out of the cancelled state.
  const fields: {
    status: AppointmentStatus;
    cancelled_by?: string | null;
    cancelled_at?: string | null;
  } = { status };
  if (status === "cancelled") {
    const staff = await getSessionStaff();
    fields.cancelled_by = staff?.full_name ?? "staff";
    fields.cancelled_at = new Date().toISOString();
  } else {
    fields.cancelled_by = null;
    fields.cancelled_at = null;
  }

  const { error } = await supabase
    .from("appointments")
    .update(fields)
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/appointments");
  return { id };
}

/**
 * Moves an appointment to a new start time. The duration (duration_min) is
 * unchanged, so the slot length stays intact.
 */
export async function rescheduleAppointment(
  id: string,
  scheduledAt: string,
): Promise<ActionResult> {
  const when = new Date(scheduledAt);
  if (Number.isNaN(when.getTime())) return { error: "invalid_date" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("appointments")
    .update({ scheduled_at: when.toISOString() })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/appointments");
  return { id };
}
