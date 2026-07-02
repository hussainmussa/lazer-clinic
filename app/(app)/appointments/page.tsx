import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { AppointmentsView } from "./appointments-view";
import type { Appointment, Client, Treatment } from "@/types/database";

export const dynamic = "force-dynamic";

export type AppointmentRow = Pick<
  Appointment,
  | "id"
  | "status"
  | "scheduled_at"
  | "duration_min"
  | "notes"
  | "client_id"
  | "treatment_id"
  | "cancelled_by"
  | "cancelled_at"
> & {
  clients: Pick<Client, "name" | "phone"> | null;
  treatment: Pick<Treatment, "name_en" | "name_he" | "name_ar"> | null;
};

export default async function AppointmentsPage() {
  const supabase = await createClient();
  const t = await getTranslations("appointments");

  const { data } = await supabase
    .from("appointments")
    .select(
      "id, status, scheduled_at, duration_min, notes, client_id, treatment_id, cancelled_by, cancelled_at, clients(name, phone), treatment:treatments(name_en, name_he, name_ar)",
    )
    .order("scheduled_at", { ascending: true })
    .returns<AppointmentRow[]>();

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <AppointmentsView appointments={data ?? []} />
    </div>
  );
}
