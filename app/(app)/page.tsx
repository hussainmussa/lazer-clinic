import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, CalendarDays, Inbox, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { priorityStyle } from "@/lib/status-styles";
import { formatElapsed } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Client, Handoff, Locale, Priority } from "@/types/database";

export const dynamic = "force-dynamic";

type RecentHandoff = Pick<
  Handoff,
  "id" | "reason" | "priority" | "created_at" | "conversation_id"
> & {
  conversations: { clients: Pick<Client, "name" | "phone"> | null } | null;
};

function startOfToday() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const t = await getTranslations("dashboard");
  const th = await getTranslations("handoffs");
  const locale = (await getLocale()) as Locale;

  const today = startOfToday();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [pending, todays, newClients, recent] = await Promise.all([
    supabase
      .from("handoffs")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .gte("scheduled_at", today.toISOString())
      .lt("scheduled_at", tomorrow.toISOString())
      .neq("status", "cancelled"),
    supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .gte("created_at", weekAgo.toISOString()),
    supabase
      .from("handoffs")
      .select(
        "id, reason, priority, created_at, conversation_id, conversations(clients(name, phone))",
      )
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<RecentHandoff[]>(),
  ]);

  const stats = [
    {
      key: "handoffs",
      icon: Inbox,
      chip: "bg-amber-100 text-amber-700",
      accent: "border-t-amber-400",
      label: t("pendingHandoffs"),
      hint: t("pendingHandoffsHint"),
      value: pending.count ?? 0,
      href: "/handoffs",
      cta: t("viewHandoffs"),
    },
    {
      key: "appointments",
      icon: CalendarDays,
      chip: "bg-primary/10 text-primary",
      accent: "border-t-primary",
      label: t("todaysAppointments"),
      hint: t("todaysAppointmentsHint"),
      value: todays.count ?? 0,
      href: "/appointments",
      cta: t("viewAppointments"),
    },
    {
      key: "clients",
      icon: Users,
      chip: "bg-emerald-100 text-emerald-700",
      accent: "border-t-emerald-400",
      label: t("newClientsThisWeek"),
      hint: t("newClientsThisWeekHint"),
      value: newClients.count ?? 0,
      href: "/clients",
      cta: t("viewClients"),
    },
  ];

  const recentHandoffs = recent.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Card
            key={s.key}
            className={cn("border-t-4 transition-shadow hover:shadow-md", s.accent)}
          >
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardDescription>{s.label}</CardDescription>
                <div className={cn("rounded-lg p-2", s.chip)}>
                  <s.icon className="size-4" />
                </div>
              </div>
              <CardTitle className="text-3xl tabular-nums">{s.value}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{s.hint}</span>
              <Button variant="ghost" size="sm" render={<Link href={s.href} />}>
                {s.cta}
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("recentHandoffs")}</CardTitle>
        </CardHeader>
        <CardContent>
          {recentHandoffs.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={t("noHandoffs")}
              className="border-0 py-6"
            />
          ) : (
            <ul className="divide-y">
              {recentHandoffs.map((h) => (
                <li key={h.id}>
                  <Link
                    href={`/conversations/${h.conversation_id}`}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {h.conversations?.clients?.name ?? th("title")}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {h.reason ?? h.conversations?.clients?.phone}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        className={cn(priorityStyle[h.priority as Priority])}
                      >
                        {th(`priority.${h.priority}`)}
                      </Badge>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {formatElapsed(h.created_at, locale)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
