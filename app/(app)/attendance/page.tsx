import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/shared/page-header";
import {
  TimeclockKiosk,
  type KioskWorker,
} from "@/app/timeclock/timeclock-kiosk";

// In-app time clock — same kiosk UI, rendered inside the CRM shell (a nav tab).
// The unauthenticated tablet kiosk still lives at the public /timeclock route.
export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const t = await getTranslations("timeclock");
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

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("pageDescription")} />
      <TimeclockKiosk initialWorkers={workers} embedded />
    </div>
  );
}
