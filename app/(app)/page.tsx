import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Clock,
  Inbox,
  Sparkles,
  Users,
} from "lucide-react";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { appointmentStatusStyle, priorityStyle } from "@/lib/status-styles";
import { formatElapsed, formatTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  Appointment,
  AppointmentStatus,
  Client,
  Handoff,
  Locale,
  Priority,
  Treatment,
} from "@/types/database";

export const dynamic = "force-dynamic";

type RecentHandoff = Pick<
  Handoff,
  "id" | "reason" | "priority" | "created_at" | "conversation_id"
> & {
  conversations: { clients: Pick<Client, "name" | "phone"> | null } | null;
};

type ScheduleRow = Pick<
  Appointment,
  "id" | "status" | "scheduled_at" | "duration_min"
> & {
  clients: Pick<Client, "name"> | null;
  treatment: Pick<Treatment, "name_en" | "name_he" | "name_ar"> | null;
};

function startOfToday() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const t = await getTranslations("dashboard");
  const th = await getTranslations("handoffs");
  const tAppt = await getTranslations("appointments");
  const tc = await getTranslations("common");
  const locale = (await getLocale()) as Locale;

  const today = startOfToday();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const weekAhead = new Date(today);
  weekAhead.setDate(weekAhead.getDate() + 7);

  const [totalClients, todays, upcoming, activeTreatments, schedule, recent] =
    await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .gte("scheduled_at", today.toISOString())
        .lt("scheduled_at", tomorrow.toISOString())
        .neq("status", "cancelled"),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .gte("scheduled_at", tomorrow.toISOString())
        .lt("scheduled_at", weekAhead.toISOString())
        .neq("status", "cancelled"),
      supabase
        .from("treatments")
        .select("id", { count: "exact", head: true })
        .eq("active", true),
      supabase
        .from("appointments")
        .select(
          "id, status, scheduled_at, duration_min, clients(name), treatment:treatments(name_en, name_he, name_ar)",
        )
        .gte("scheduled_at", today.toISOString())
        .lt("scheduled_at", tomorrow.toISOString())
        .neq("status", "cancelled")
        .order("scheduled_at", { ascending: true })
        .returns<ScheduleRow[]>(),
      supabase
        .from("handoffs")
        .select(
          "id, reason, priority, created_at, conversation_id, conversations(clients(name, phone))",
        )
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(6)
        .returns<RecentHandoff[]>(),
    ]);

  const stats = [
    {
      key: "clients",
      icon: Users,
      iconBg: "bg-gradient-to-br from-emerald-400 to-teal-500",
      label: t("totalClients"),
      hint: t("totalClientsHint"),
      value: totalClients.count ?? 0,
      href: "/clients",
      cta: t("viewClients"),
    },
    {
      key: "appointments",
      icon: CalendarDays,
      iconBg: "bg-brand-gradient",
      label: t("todaysAppointments"),
      hint: t("todaysAppointmentsHint"),
      value: todays.count ?? 0,
      href: "/appointments",
      cta: t("viewAppointments"),
    },
    {
      key: "upcoming",
      icon: CalendarClock,
      iconBg: "bg-gradient-to-br from-sky-400 to-blue-600",
      label: t("upcomingAppointments"),
      hint: t("upcomingAppointmentsHint"),
      value: upcoming.count ?? 0,
      href: "/appointments",
      cta: t("viewAppointments"),
    },
    {
      key: "treatments",
      icon: Sparkles,
      iconBg: "bg-gradient-to-br from-fuchsia-400 to-purple-600",
      label: t("activeTreatments"),
      hint: t("activeTreatmentsHint"),
      value: activeTreatments.count ?? 0,
      href: "/treatments",
      cta: tc("viewAll"),
    },
  ];

  const scheduleRows = schedule.data ?? [];
  const recentHandoffs = recent.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.key}
            href={s.href}
            className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Card className="relative h-full overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl">
              {/* Soft coloured glow bleeding from the corner. */}
              <div
                aria-hidden
                className={cn(
                  "pointer-events-none absolute -end-8 -top-8 size-28 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-35",
                  s.iconBg,
                )}
              />
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardDescription className="font-medium">
                    {s.label}
                  </CardDescription>
                  <div
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl text-white shadow-md",
                      s.iconBg,
                    )}
                  >
                    <s.icon className="size-5" />
                  </div>
                </div>
                <CardTitle className="font-heading text-4xl font-bold tabular-nums">
                  {s.value}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{s.hint}</span>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                  {s.cta}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Today's schedule */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4 text-muted-foreground" />
              {t("todaysSchedule")}
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              render={<Link href="/appointments" />}
            >
              {tc("viewAll")}
              <ArrowRight className="size-4 rtl:rotate-180" />
            </Button>
          </CardHeader>
          <CardContent>
            {scheduleRows.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title={t("noScheduleToday")}
                className="border-0 py-8"
              />
            ) : (
              <ul className="divide-y">
                {scheduleRows.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex w-14 shrink-0 flex-col items-center">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatTime(a.scheduled_at, locale)}
                      </span>
                      <span className="text-[0.7rem] text-muted-foreground tabular-nums">
                        {a.duration_min} {tc("minutes")}
                      </span>
                    </div>
                    <span
                      aria-hidden
                      className="bg-brand-gradient h-9 w-1 shrink-0 rounded-full"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {a.clients?.name ?? tc("none")}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.treatment?.[`name_${locale}`] ?? tc("none")}
                      </p>
                    </div>
                    <Badge
                      className={cn(
                        appointmentStatusStyle[a.status as AppointmentStatus],
                      )}
                    >
                      {tAppt(`status.${a.status}`)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent activity (pending handoffs) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <Inbox className="size-4 text-muted-foreground" />
              {t("recentHandoffs")}
            </CardTitle>
            {recentHandoffs.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                render={<Link href="/handoffs" />}
              >
                {tc("viewAll")}
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {recentHandoffs.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title={t("noHandoffs")}
                className="border-0 py-8"
              />
            ) : (
              <ul className="divide-y">
                {recentHandoffs.map((h) => (
                  <li key={h.id}>
                    <Link
                      href={`/conversations/${h.conversation_id}`}
                      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60"
                    >
                      <Avatar size="sm">
                        <AvatarFallback>
                          {initials(h.conversations?.clients?.name ?? "?")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {h.conversations?.clients?.name ?? th("title")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {h.reason ?? h.conversations?.clients?.phone}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge
                          className={cn(priorityStyle[h.priority as Priority])}
                        >
                          {th(`priority.${h.priority}`)}
                        </Badge>
                        <span className="text-[0.7rem] tabular-nums text-muted-foreground">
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
    </div>
  );
}
