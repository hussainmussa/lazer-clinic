import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CalendarDays,
  Clock,
  Globe,
  Inbox,
  MessagesSquare,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Card,
  CardContent,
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

  const [
    totalClients,
    todays,
    upcoming,
    activeTreatments,
    schedule,
    recent,
    botReplies,
    remindersSent,
  ] = await Promise.all([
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
      // Impact metrics: replies the bot has sent, and reminders sent out.
      supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("role", "bot"),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .not("reminder_24h_at", "is", null),
    ]);

  const stats = [
    {
      key: "clients",
      icon: Users,
      card: "border-violet-100 bg-violet-50 dark:border-violet-500/20 dark:bg-violet-500/10",
      tile: "bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
      label: t("totalClients"),
      hint: t("totalClientsHint"),
      value: totalClients.count ?? 0,
      href: "/clients",
    },
    {
      key: "appointments",
      icon: CalendarDays,
      card: "border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10",
      tile: "bg-rose-100 text-rose-500 dark:bg-rose-500/20 dark:text-rose-300",
      label: t("todaysAppointments"),
      hint: t("todaysAppointmentsHint"),
      value: todays.count ?? 0,
      href: "/appointments",
    },
    {
      key: "upcoming",
      icon: CalendarClock,
      card: "border-sky-100 bg-sky-50 dark:border-sky-500/20 dark:bg-sky-500/10",
      tile: "bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
      label: t("upcomingAppointments"),
      hint: t("upcomingAppointmentsHint"),
      value: upcoming.count ?? 0,
      href: "/appointments",
    },
    {
      key: "treatments",
      icon: Sparkles,
      card: "border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10",
      tile: "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
      label: t("activeTreatments"),
      hint: t("activeTreatmentsHint"),
      value: activeTreatments.count ?? 0,
      href: "/treatments",
    },
  ];

  // "Advantages" shown as numbers: two always-true capabilities + two live
  // metrics that grow as the clinic uses the system.
  const highlights = [
    {
      key: "alwaysOn",
      icon: Zap,
      iconBg: "bg-gradient-to-br from-amber-400 to-orange-500",
      value: "24/7",
      label: t("hlAlwaysOn"),
      hint: t("hlAlwaysOnHint"),
    },
    {
      key: "languages",
      icon: Globe,
      iconBg: "bg-gradient-to-br from-sky-400 to-indigo-500",
      value: "3",
      label: t("hlLanguages"),
      hint: t("hlLanguagesHint"),
    },
    {
      key: "replies",
      icon: MessagesSquare,
      iconBg: "bg-brand-gradient",
      value: botReplies.count ?? 0,
      label: t("hlReplies"),
      hint: t("hlRepliesHint"),
    },
    {
      key: "reminders",
      icon: BellRing,
      iconBg: "bg-gradient-to-br from-emerald-400 to-teal-500",
      value: remindersSent.count ?? 0,
      label: t("hlReminders"),
      hint: t("hlRemindersHint"),
    },
  ];

  const scheduleRows = schedule.data ?? [];
  const recentHandoffs = recent.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-2 border-b pb-5 text-center">
        <Image
          src="/silky-touch-logo.png"
          alt="Silky Touch by Haia"
          width={1496}
          height={1274}
          priority
          className="h-auto w-40"
        />
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.key}
            href={s.href}
            className={cn(
              "group rounded-2xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:p-4",
              s.card,
            )}
          >
            <div className="flex items-start justify-between">
              <div
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl",
                  s.tile,
                )}
              >
                <s.icon className="size-5" />
              </div>
              <ArrowRight className="size-4 text-foreground/25 transition-colors group-hover:text-foreground/60 rtl:rotate-180" />
            </div>
            <p className="mt-3 font-heading text-2xl font-bold tabular-nums sm:text-3xl">
              {s.value}
            </p>
            <p className="text-sm font-medium leading-tight">{s.label}</p>
            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
              {s.hint}
            </p>
          </Link>
        ))}
      </div>

      {/* Impact highlights — the product's advantages, as a slim pill strip. */}
      <section className="space-y-2">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          {t("hlTitle")}
        </h2>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
          {highlights.map((h) => (
            <div
              key={h.key}
              className="flex shrink-0 items-center gap-2.5 rounded-full border bg-card px-3.5 py-2 shadow-sm"
            >
              <div
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-white",
                  h.iconBg,
                )}
              >
                <h.icon className="size-3.5" />
              </div>
              <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                <span className="font-heading text-sm font-bold tabular-nums">
                  {h.value}
                </span>
                <span className="text-xs text-muted-foreground">{h.label}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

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
