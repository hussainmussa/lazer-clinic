import { createAdminClient } from "@/lib/supabase/admin";
import { TimeclockKiosk, type KioskWorker } from "./timeclock-kiosk";

// Public, unauthenticated kiosk (added to PUBLIC_PATHS in the middleware).
export const dynamic = "force-dynamic";

export default async function TimeclockPage() {
  const db = createAdminClient();

  const { data: staff } = await db
    .from("staff")
    .select("id, full_name, pin_hash")
    .eq("active", true)
    .order("full_name");

  const { data: open } = await db
    .from("time_entries")
    .select("staff_id, clock_in_at")
    .is("clock_out_at", null);

  const openBy = new Map((open ?? []).map((o) => [o.staff_id, o.clock_in_at]));

  const workers: KioskWorker[] = (staff ?? []).map((s) => ({
    id: s.id,
    name: s.full_name,
    hasPin: !!s.pin_hash,
    clockedInSince: openBy.get(s.id) ?? null,
  }));

  return <TimeclockKiosk initialWorkers={workers} />;
}
