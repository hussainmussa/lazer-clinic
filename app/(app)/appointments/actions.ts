"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
  const { error } = await supabase
    .from("appointments")
    .update({ status })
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
