"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { verifySecret, shiftMs } from "@/lib/time-clock";

/**
 * Time-clock kiosk actions. This page is UNAUTHENTICATED (a shared tablet), so
 * every call proves identity/authority with a secret: workers with their PIN,
 * managers with the global password. All DB access is via the service-role
 * admin client (the tables are RLS-locked to it).
 */

export type PunchResult =
  | { ok: true; action: "in" | "out"; at: string; name: string }
  | { ok: false; error: "bad_pin" | "no_pin" | "already_in" | "not_in" | "unknown" };

/** Clock a worker in or out after verifying their PIN. */
export async function punch(
  staffId: string,
  pin: string,
  action: "in" | "out",
): Promise<PunchResult> {
  const db = createAdminClient();

  const { data: staff } = await db
    .from("staff")
    .select("id, full_name, pin_hash, active")
    .eq("id", staffId)
    .single();

  if (!staff || !staff.active) return { ok: false, error: "unknown" };
  if (!staff.pin_hash) return { ok: false, error: "no_pin" };
  if (!verifySecret(pin, staff.pin_hash)) return { ok: false, error: "bad_pin" };

  // Current open shift, if any.
  const { data: open } = await db
    .from("time_entries")
    .select("id, clock_in_at")
    .eq("staff_id", staffId)
    .is("clock_out_at", null)
    .maybeSingle();

  if (action === "in") {
    if (open) return { ok: false, error: "already_in" };
    const { data: row, error } = await db
      .from("time_entries")
      .insert({ staff_id: staffId, source: "kiosk" })
      .select("clock_in_at")
      .single();
    if (error || !row) return { ok: false, error: "unknown" };
    return { ok: true, action: "in", at: row.clock_in_at, name: staff.full_name };
  }

  // action === "out"
  if (!open) return { ok: false, error: "not_in" };
  const nowIso = new Date().toISOString();
  const { error } = await db
    .from("time_entries")
    .update({ clock_out_at: nowIso })
    .eq("id", open.id);
  if (error) return { ok: false, error: "unknown" };
  return { ok: true, action: "out", at: nowIso, name: staff.full_name };
}

// ── Manager side ──────────────────────────────────────────────────────────

async function managerOk(password: string): Promise<boolean> {
  const db = createAdminClient();
  const { data } = await db
    .from("time_clock_config")
    .select("manager_pw_hash")
    .eq("id", true)
    .maybeSingle();
  return verifySecret(password, data?.manager_pw_hash ?? null);
}

export type ReportEntry = {
  id: string;
  clock_in_at: string;
  clock_out_at: string | null;
  edited: boolean;
  ms: number;
};
export type ReportWorker = {
  staffId: string;
  name: string;
  isOpen: boolean;
  totalMs: number;
  entries: ReportEntry[];
};
export type ManagerReport =
  | { ok: true; workers: ReportWorker[]; sinceIso: string }
  | { ok: false; error: "bad_password" };

/** Timesheet for the last `days` days (default 14), grouped by worker. */
export async function managerReport(
  password: string,
  days = 14,
): Promise<ManagerReport> {
  if (!(await managerOk(password))) return { ok: false, error: "bad_password" };
  const db = createAdminClient();
  const since = new Date(Date.now() - days * 86400_000);
  const sinceIso = since.toISOString();

  const { data: staff } = await db
    .from("staff")
    .select("id, full_name")
    .eq("active", true)
    .order("full_name");

  const { data: entries } = await db
    .from("time_entries")
    .select("id, staff_id, clock_in_at, clock_out_at, edited_by")
    .gte("clock_in_at", sinceIso)
    .order("clock_in_at", { ascending: false });

  const now = Date.now();
  const workers: ReportWorker[] = (staff ?? []).map((s) => {
    const rows = (entries ?? []).filter((e) => e.staff_id === s.id);
    const mapped: ReportEntry[] = rows.map((e) => ({
      id: e.id,
      clock_in_at: e.clock_in_at,
      clock_out_at: e.clock_out_at,
      edited: !!e.edited_by,
      ms: shiftMs(e.clock_in_at, e.clock_out_at, now),
    }));
    return {
      staffId: s.id,
      name: s.full_name,
      isOpen: rows.some((e) => e.clock_out_at === null),
      totalMs: mapped.reduce((sum, e) => sum + e.ms, 0),
      entries: mapped,
    };
  });

  return { ok: true, workers, sinceIso };
}

type ManagerActionResult = { ok: boolean; error?: "bad_password" | "unknown" };

/** Overwrite a punch's in/out times (manager correction). */
export async function managerEditEntry(
  password: string,
  entryId: string,
  patch: { clock_in_at?: string; clock_out_at?: string | null },
): Promise<ManagerActionResult> {
  if (!(await managerOk(password))) return { ok: false, error: "bad_password" };
  const db = createAdminClient();
  const { error } = await db
    .from("time_entries")
    .update({ ...patch, source: "manager", edited_by: null, note: "manager edit" })
    .eq("id", entryId);
  return error ? { ok: false, error: "unknown" } : { ok: true };
}

/** Delete a punch entirely. */
export async function managerDeleteEntry(
  password: string,
  entryId: string,
): Promise<ManagerActionResult> {
  if (!(await managerOk(password))) return { ok: false, error: "bad_password" };
  const db = createAdminClient();
  const { error } = await db.from("time_entries").delete().eq("id", entryId);
  return error ? { ok: false, error: "unknown" } : { ok: true };
}

/** Force-close a worker's open shift (they forgot to clock out). */
export async function managerForceOut(
  password: string,
  staffId: string,
): Promise<ManagerActionResult> {
  if (!(await managerOk(password))) return { ok: false, error: "bad_password" };
  const db = createAdminClient();
  const { error } = await db
    .from("time_entries")
    .update({ clock_out_at: new Date().toISOString(), note: "forced by manager" })
    .eq("staff_id", staffId)
    .is("clock_out_at", null);
  return error ? { ok: false, error: "unknown" } : { ok: true };
}
