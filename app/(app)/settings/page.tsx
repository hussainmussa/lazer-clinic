import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { LanguageSetting } from "./language-setting";
import { PasswordSetting } from "./password-setting";

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const tc = await getTranslations("common");
  const ts = await getTranslations("schedule");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const staff = await getSessionStaff();
  const email = user?.email ?? "—";

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("accountSection")}</CardTitle>
          <CardDescription>{t("accountDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {staff?.full_name ? (
            <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
              <span className="text-sm text-muted-foreground">{tc("name")}</span>
              <span className="text-sm font-medium">{staff.full_name}</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
            <span className="text-sm text-muted-foreground">{tc("email")}</span>
            <span dir="ltr" className="truncate text-sm font-medium">
              {email}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("languageSection")}</CardTitle>
          <CardDescription>{t("languageDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <LanguageSetting />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("passwordSection")}</CardTitle>
          <CardDescription>{t("passwordDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordSetting />
        </CardContent>
      </Card>

      {staff?.role === "admin" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{ts("title")}</CardTitle>
            <CardDescription>{ts("description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" render={<Link href="/settings/hours" />}>
              {ts("manageLink")}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
