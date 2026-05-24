import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { ClientsTable } from "./clients-table";
import { AddClientDialog } from "./add-client-dialog";
import type { Client } from "@/types/database";

export const dynamic = "force-dynamic";

export type ClientListRow = Pick<
  Client,
  "id" | "name" | "phone" | "status" | "last_contact_at"
>;

export default async function ClientsPage() {
  const supabase = await createClient();
  const t = await getTranslations("clients");

  const { data } = await supabase
    .from("clients")
    .select("id, name, phone, status, last_contact_at")
    .order("created_at", { ascending: false })
    .returns<ClientListRow[]>();

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")}>
        <AddClientDialog />
      </PageHeader>
      <ClientsTable clients={data ?? []} />
    </div>
  );
}
