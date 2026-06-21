"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, List } from "lucide-react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/shared/empty-state";
import {
  appointmentStatusHex,
  appointmentStatusStyle,
} from "@/lib/status-styles";
import { formatDateTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentStatus, Locale } from "@/types/database";
import type { AppointmentRow } from "./page";
import { AppointmentCalendar } from "./appointment-calendar";
import { AppointmentDialog } from "./appointment-dialog";

const STATUSES: AppointmentStatus[] = [
  "booked",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
];

export function AppointmentsView({
  appointments,
}: {
  appointments: AppointmentRow[];
}) {
  const t = useTranslations("appointments");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;

  const [status, setStatus] = useState<AppointmentStatus | "all">("all");
  const [selected, setSelected] = useState<AppointmentRow | null>(null);
  const [view, setView] = useState("calendar");

  // The calendar grid is unusable on a phone — default to the list view there.
  // (Runs after mount to avoid an SSR/hydration mismatch; the user can still
  // switch back to the calendar.)
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setView("list");
  }, []);

  const statusItems = useMemo<Record<string, string>>(() => {
    const base: Record<string, string> = { all: tc("all") };
    for (const s of STATUSES) base[s] = t(`status.${s}`);
    return base;
  }, [t, tc]);

  const filtered = useMemo(() => {
    if (status === "all") return appointments;
    return appointments.filter((a) => a.status === status);
  }, [appointments, status]);

  return (
    <Tabs value={view} onValueChange={(v) => v && setView(v)} className="gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <TabsList>
          <TabsTrigger value="calendar">
            <CalendarDays />
            {t("calendarView")}
          </TabsTrigger>
          <TabsTrigger value="list">
            <List />
            {t("listView")}
          </TabsTrigger>
        </TabsList>

        <Select
          value={status}
          onValueChange={(v) => {
            if (v) setStatus(v as AppointmentStatus | "all");
          }}
          items={statusItems}
        >
          <SelectTrigger className="w-40" aria-label={t("filterStatus")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tc("all")}</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <TabsContent value="calendar" className="space-y-3">
        {appointments.length === 0 ? (
          <EmptyState icon={CalendarDays} title={t("empty")} />
        ) : (
          <>
            <StatusLegend
              label={t("legend")}
              labelFor={(s) => t(`status.${s}`)}
            />
            <AppointmentCalendar appointments={filtered} onSelect={setSelected} />
          </>
        )}
      </TabsContent>

      <TabsContent value="list">
        {filtered.length === 0 ? (
          <EmptyState icon={List} title={t("emptyList")} />
        ) : (
          <>
            {/* Mobile: tappable cards */}
            <ul className="space-y-2 md:hidden">
              {filtered.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(a)}
                    className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-start transition-colors active:bg-muted/50"
                  >
                    <Avatar size="sm">
                      <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
                        {a.clients?.name ? initials(a.clients.name) : "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          {a.clients?.name ?? "—"}
                        </span>
                        <Badge className={cn("shrink-0", appointmentStatusStyle[a.status])}>
                          {t(`status.${a.status}`)}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="truncate">
                          {a.treatment?.[`name_${locale}`] ?? "—"}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatDateTime(a.scheduled_at, locale)}
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {/* Desktop: table */}
            <div className="hidden overflow-hidden rounded-xl border md:block">
            <Table containerClassName="max-h-[calc(100svh-19rem)]">
              <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("columnClient")}</TableHead>
                  <TableHead>{t("columnTime")}</TableHead>
                  <TableHead>{t("columnTreatment")}</TableHead>
                  <TableHead>{t("columnStatus")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((a) => (
                  <TableRow
                    key={a.id}
                    className="cursor-pointer"
                    onClick={() => setSelected(a)}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar size="sm">
                          <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
                            {a.clients?.name ? initials(a.clients.name) : "?"}
                          </AvatarFallback>
                        </Avatar>
                        <span>{a.clients?.name ?? "—"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {formatDateTime(a.scheduled_at, locale)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {a.treatment?.[`name_${locale}`] ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge className={cn(appointmentStatusStyle[a.status])}>
                        {t(`status.${a.status}`)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </>
        )}
      </TabsContent>

      <AppointmentDialog
        appointment={selected}
        onOpenChange={(next) => {
          if (!next) setSelected(null);
        }}
      />
    </Tabs>
  );
}

function StatusLegend({
  label,
  labelFor,
}: {
  label: string;
  labelFor: (s: AppointmentStatus) => string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-xs text-muted-foreground">
      <span className="font-medium">{label}:</span>
      {STATUSES.map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 rounded-full"
            style={{ backgroundColor: appointmentStatusHex[s] }}
          />
          {labelFor(s)}
        </span>
      ))}
    </div>
  );
}
