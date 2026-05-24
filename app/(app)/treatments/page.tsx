import { getTranslations } from "next-intl/server";
import { Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TreatmentsManager } from "./treatments-manager";
import type { Treatment } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function TreatmentsPage() {
  const supabase = await createClient();
  const t = await getTranslations("treatments");
  const staff = await getSessionStaff();
  const canWrite = staff ? can(staff.role, "treatments", "write") : false;

  const { data } = await supabase
    .from("treatments")
    .select("*")
    .order("active", { ascending: false })
    .order("name_en", { ascending: true })
    .returns<Treatment[]>();

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      {!canWrite ? (
        <Alert>
          <Info className="size-4" />
          <AlertDescription>{t("readOnlyNotice")}</AlertDescription>
        </Alert>
      ) : null}

      <TreatmentsManager treatments={data ?? []} canWrite={canWrite} />
    </div>
  );
}
