import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { fetchSchedule } from "@/lib/clinic-hours";
import { PageHeader } from "@/components/shared/page-header";
import { Separator } from "@/components/ui/separator";
import { HoursEditor } from "./hours-editor";
import { GenderHoursEditor } from "./gender-hours";

export const dynamic = "force-dynamic";

/**
 * Clinic schedule settings — weekly hours + closures (days off / holidays /
 * vacations / custom hours). Admin-only; the bot reads the same schedule so it
 * never offers or books on a closed day or outside hours.
 */
export default async function HoursSettingsPage() {
  const staff = await getSessionStaff();
  if (staff?.role !== "admin") redirect("/settings");

  const schedule = await fetchSchedule(createAdminClient());
  const t = await getTranslations("schedule");

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <GenderHoursEditor windows={schedule.genderWindows} />
      <Separator />
      <HoursEditor hours={schedule.hours} closures={schedule.closures} />
    </div>
  );
}
