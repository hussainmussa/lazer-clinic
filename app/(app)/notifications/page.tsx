import { getLocale, getTranslations } from "next-intl/server";
import { BellRing } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Locale } from "@/types/database";

export const dynamic = "force-dynamic";

type NotifRow = {
  id: string;
  type: string;
  status: string;
  error: string | null;
  created_at: string;
  clients: { name: string | null } | null;
  appointments: { scheduled_at: string } | null;
};

const TYPE_KEY: Record<string, string> = {
  reminder_48h: "reminder_48h",
  reminder_24h: "reminder_24h",
  reminder_2h: "reminder_2h",
  postcare: "postcare",
  wellbeing: "wellbeing",
  rebook: "rebook",
  manual: "manual",
};

export default async function NotificationsPage() {
  const t = await getTranslations("notifications");
  const locale = (await getLocale()) as Locale;

  // Read with the service-role client — the table is RLS-locked to the server,
  // and this page already sits behind the staff auth gate.
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("notifications")
    .select(
      "id, type, status, error, created_at, clients(name), appointments(scheduled_at)",
    )
    .order("created_at", { ascending: false })
    .limit(200)
    .returns<NotifRow[]>();

  const rows = data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      {rows.length === 0 ? (
        <EmptyState icon={BellRing} title={t("empty")} />
      ) : (
        <ul className="space-y-2">
          {rows.map((n) => {
            const failed = n.status === "failed";
            const typeKey = TYPE_KEY[n.type] ?? "manual";
            return (
              <li
                key={n.id}
                className={cn(
                  "rounded-xl border bg-card p-3.5 shadow-sm",
                  failed && "border-red-200 dark:border-red-500/30",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {n.clients?.name ?? "—"}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {t(`type.${typeKey}`)}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      "shrink-0",
                      failed
                        ? "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
                    )}
                  >
                    {t(`status.${failed ? "failed" : "sent"}`)}
                  </Badge>
                </div>
                <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                  {formatDateTime(n.created_at, locale)}
                </p>
                {failed && n.error ? (
                  <p className="mt-1 truncate text-xs text-red-600 dark:text-red-400">
                    {n.error}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
