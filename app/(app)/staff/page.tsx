import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/shared/page-header";
import { StaffManager } from "./staff-manager";
import type { Staff } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const me = await getSessionStaff();
  if (!me || !can(me.role, "staff", "read")) notFound();

  const supabase = await createClient();
  const t = await getTranslations("staff");

  const { data } = await supabase
    .from("staff")
    .select("*")
    .order("full_name", { ascending: true })
    .returns<Staff[]>();

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <StaffManager staff={data ?? []} currentStaffId={me.id} />
    </div>
  );
}
