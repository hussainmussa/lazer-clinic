"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Clock, List, Ban } from "lucide-react";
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
import { MobileDayAgenda } from "./mobile-day-agenda";
import { AppointmentDialog } from "./appointment-dialog";

// Cancelled appointments live in their own tab — everywhere else shows only
// these "active" statuses, so a cancellation simply drops off the schedule
// rather than lingering as a crossed-out segment.
const STATUSES: AppointmentStatus[] = [
  "booked",
  "confirmed",
  "completed",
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
  const [isMobile, setIsMobile] = useState(false);

  // On phones, default to the list and swap the calendar grid for the
  // touch-friendly day agenda. (After mount to avoid a hydration mismatch.)
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    setIsMobile(mobile);
    if (mobile) setView("list");
  }, []);

  const statusItems = useMemo<Record<string, string>>(() => {
    const base: Record<string, string> = { all: tc("all") };
    for (const s of STATUSES) base[s] = t(`status.${s}`);
    return base;
  }, [t, tc]);

  // Cancelled appointments are kept entirely separate from the schedule.
  const active = useMemo(
    () => appointments.filter((a) => a.status !== "cancelled"),
    [appointments],
  );
  const cancelled = useMemo(
    () => appointments.filter((a) => a.status === "cancelled"),
    [appointments],
  );

  const filtered = useMemo(() => {
    if (status === "all") return active;
    return active.filter((a) => a.status === status);
  }, [active, status]);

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
          <TabsTrigger value="cancelled">
            <Ban />
            {t("status.cancelled")}
            {cancelled.length > 0 && (
              <span className="ms-1 rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">
                {cancelled.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Status filter only applies to the schedule, not the cancelled list. */}
        {view !== "cancelled" && (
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
        )}
      </div>

      <TabsContent value="calendar" className="space-y-3">
        {active.length === 0 ? (
          <EmptyState icon={CalendarDays} title={t("empty")} />
        ) : isMobile ? (
          <MobileDayAgenda appointments={filtered} onSelect={setSelected} />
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
          <AppointmentList
            appointments={filtered}
            onSelect={setSelected}
            locale={locale}
            t={t}
          />
        )}
      </TabsContent>

      <TabsContent value="cancelled">
        {cancelled.length === 0 ? (
          <EmptyState icon={Ban} title={t("emptyCancelled")} />
        ) : (
          <AppointmentList
            appointments={cancelled}
            onSelect={setSelected}
            locale={locale}
            t={t}
          />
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

/** Shared list rendering (mobile cards + desktop table) for the List and
 *  Cancelled tabs. */
function AppointmentList({
  appointments,
  onSelect,
  locale,
  t,
}: {
  appointments: AppointmentRow[];
  onSelect: (a: AppointmentRow) => void;
  locale: Locale;
  t: ReturnType<typeof useTranslations>;
}) {
  // For cancelled rows, who did it: a staff name, or the 'client' sentinel
  // (cancelled via the WhatsApp bot) shown as a friendly label.
  const cancelledBy = (a: AppointmentRow) =>
    a.status === "cancelled" && a.cancelled_by
      ? a.cancelled_by === "client"
        ? t("cancelledByClient")
        : a.cancelled_by
      : null;

  return (
    <>
      {/* Mobile: tappable cards */}
      <ul className="space-y-2 md:hidden">
        {appointments.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onSelect(a)}
              style={{ borderInlineStartColor: appointmentStatusHex[a.status] }}
              className="w-full rounded-xl border border-s-4 bg-card p-3.5 text-start shadow-sm transition-colors active:bg-muted/40"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="truncate font-semibold">
                  {a.clients?.name ?? "—"}
                </span>
                <Badge className={cn("shrink-0", appointmentStatusStyle[a.status])}>
                  {t(`status.${a.status}`)}
                </Badge>
              </div>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {a.treatment?.[`name_${locale}`] ?? "—"}
              </p>
              <p
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium tabular-nums"
                style={{ color: appointmentStatusHex[a.status] }}
              >
                <Clock className="size-3.5" />
                {formatDateTime(a.scheduled_at, locale)}
              </p>
              {cancelledBy(a) ? (
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {t("cancelledBy", { who: cancelledBy(a)! })}
                </p>
              ) : null}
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
            {appointments.map((a) => (
              <TableRow
                key={a.id}
                className="cursor-pointer"
                onClick={() => onSelect(a)}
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
                  {cancelledBy(a) ? (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {t("cancelledBy", { who: cancelledBy(a)! })}
                    </span>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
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
