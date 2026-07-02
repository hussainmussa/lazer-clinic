"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";

export interface ScheduleActionResult {
  error?: string;
  ok?: boolean;
}

async function requireAdmin(): Promise<boolean> {
  const staff = await getSessionStaff();
  return staff?.role === "admin";
}

export async function saveWeeklyHours(
  rows: { weekday: number; is_open: boolean; open_time: string; close_time: string }[],
): Promise<ScheduleActionResult> {
  if (!(await requireAdmin())) return { error: "forbidden" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("clinic_hours")
    .upsert(rows, { onConflict: "weekday" });
  if (error) return { error: error.message };
  revalidatePath("/settings/hours");
  return { ok: true };
}

export async function addClosure(input: {
  start_date: string;
  end_date: string;
  closed: boolean;
  open_time?: string;
  close_time?: string;
  reason?: string;
}): Promise<ScheduleActionResult> {
  if (!(await requireAdmin())) return { error: "forbidden" };
  if (!input.start_date) return { error: "missing_date" };
  const end = input.end_date || input.start_date;
  const admin = createAdminClient();
  const { error } = await admin.from("clinic_closures").insert({
    start_date: input.start_date,
    end_date: end,
    open_time: input.closed ? null : input.open_time || "09:00",
    close_time: input.closed ? null : input.close_time || "18:00",
    reason: input.reason?.trim() || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/settings/hours");
  return { ok: true };
}

export async function deleteClosure(id: string): Promise<ScheduleActionResult> {
  if (!(await requireAdmin())) return { error: "forbidden" };
  const admin = createAdminClient();
  const { error } = await admin.from("clinic_closures").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings/hours");
  return { ok: true };
}

/**
 * Full-replace the weekly women/men schedule. Each weekday can have a women
 * window and/or a men window; a disabled column means that gender isn't served
 * that day. Wipes and re-inserts so the table always mirrors the grid exactly.
 */
export async function saveGenderSchedule(
  days: {
    weekday: number;
    women: { open: boolean; start: string; end: string };
    men: { open: boolean; start: string; end: string };
  }[],
): Promise<ScheduleActionResult> {
  if (!(await requireAdmin())) return { error: "forbidden" };

  const rows: {
    weekday: number;
    start_time: string;
    end_time: string;
    gender: "male" | "female";
  }[] = [];
  for (const d of days) {
    if (d.weekday < 0 || d.weekday > 6) return { error: "bad_weekday" };
    for (const [gender, col] of [
      ["female", d.women],
      ["male", d.men],
    ] as const) {
      if (!col.open) continue;
      if (!col.start || !col.end || col.start >= col.end) {
        return { error: "bad_time_range" };
      }
      rows.push({ weekday: d.weekday, start_time: col.start, end_time: col.end, gender });
    }
  }

  const admin = createAdminClient();
  const del = await admin
    .from("clinic_gender_windows")
    .delete()
    .gte("weekday", 0);
  if (del.error) return { error: del.error.message };
  if (rows.length) {
    const { error } = await admin.from("clinic_gender_windows").insert(rows);
    if (error) return { error: error.message };
  }
  revalidatePath("/settings/hours");
  return { ok: true };
}
