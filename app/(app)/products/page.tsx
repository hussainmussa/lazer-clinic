import { getTranslations } from "next-intl/server";
import { Info } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ProductsManager } from "./products-manager";
import type { Product } from "@/types/database";

export const dynamic = "force-dynamic";

async function fetchProducts(): Promise<Product[]> {
  // The POS tables are RLS-locked with no policies, so reads go through the
  // service-role client. Tolerate the table not existing yet (pre-migration).
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("products")
      .select("*")
      .order("active", { ascending: false })
      .order("name_en", { ascending: true })
      .returns<Product[]>();
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function ProductsPage() {
  const t = await getTranslations("products");
  const staff = await getSessionStaff();
  const canWrite = staff ? can(staff.role, "products", "write") : false;

  const products = await fetchProducts();

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      {!canWrite ? (
        <Alert>
          <Info className="size-4" />
          <AlertDescription>{t("readOnlyNotice")}</AlertDescription>
        </Alert>
      ) : null}

      <ProductsManager products={products} canWrite={canWrite} />
    </div>
  );
}
