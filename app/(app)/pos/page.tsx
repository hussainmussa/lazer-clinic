import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/shared/page-header";
import { PosTerminal, type ClientOption } from "./pos-terminal";
import type { Product, Sale, Treatment } from "@/types/database";

export const dynamic = "force-dynamic";

async function fetchProducts(): Promise<Product[]> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("active", true)
      .order("name_en", { ascending: true })
      .returns<Product[]>();
    return data ?? [];
  } catch {
    return [];
  }
}

type RecentSaleRow = Pick<
  Sale,
  "id" | "receipt_number" | "total_agorot" | "status" | "completed_at" | "client_id"
>;

async function fetchRecentSales(): Promise<RecentSaleRow[]> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("sales")
      .select("id, receipt_number, total_agorot, status, completed_at, client_id")
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(8)
      .returns<RecentSaleRow[]>();
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function PosPage() {
  const t = await getTranslations("pos");
  const supabase = await createClient();

  const [{ data: treatments }, { data: clients }, products, recentSales] =
    await Promise.all([
      supabase
        .from("treatments")
        .select("*")
        .eq("active", true)
        .order("name_en", { ascending: true })
        .returns<Treatment[]>(),
      supabase
        .from("clients")
        .select("id, name, phone")
        .order("last_contact_at", { ascending: false, nullsFirst: false })
        .limit(500)
        .returns<ClientOption[]>(),
      fetchProducts(),
      fetchRecentSales(),
    ]);

  // Map client names onto recent sales for the optional recent-sales list.
  const clientNames = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const recent = recentSales.map((s) => ({
    ...s,
    client_name: clientNames.get(s.client_id) ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <PosTerminal
        clients={clients ?? []}
        treatments={treatments ?? []}
        products={products}
        recentSales={recent}
      />
    </div>
  );
}
