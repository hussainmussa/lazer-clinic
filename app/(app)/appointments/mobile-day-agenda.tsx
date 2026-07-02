"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { appointmentStatusHex, appointmentStatusStyle } from "@/lib/status-styles";
import { cn } from "@/lib/utils";
import type { Locale } from "@/types/database";
import type { AppointmentRow } from "./page";

const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const sameDay = (a: Date, b: Date) =>
  startOfDay(a).getTime() === startOfDay(b).getTime();
const sameMonth = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

/**
 * Phone-friendly day view: navigate by month, pick a day from the strip, then
 * see that day's appointments as roomy timeline cards.
 */
export function MobileDayAgenda({
  appointments,
  onSelect,
}: {
  appointments: AppointmentRow[];
  onSelect: (a: AppointmentRow) => void;
}) {
  const locale = useLocale() as Locale;
  const t = useTranslations("appointments");
  const tc = useTranslations("common");

  const today = useMemo(() => startOfDay(new Date()), []);
  const [selected, setSelected] = useState<Date>(today);
  const [monthCursor, setMonthCursor] = useState<Date>(firstOfMonth(today));

  const selectedRef = useRef<HTMLButtonElement>(null);

  // All days of the month currently in view.
  const monthDays = useMemo(() => {
    const y = monthCursor.getFullYear();
    const m = monthCursor.getMonth();
    const count = new Date(y, m + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => new Date(y, m, i + 1));
  }, [monthCursor]);

  // Keep the selected (or today's) chip scrolled into view.
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [monthCursor, selected]);

  const fmtWeekday = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "short" }),
    [locale],
  );
  const fmtDay = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric" }),
    [locale],
  );
  const fmtMonth = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
    [locale],
  );
  const fmtTime = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    [locale],
  );

  const apptDays = useMemo(
    () =>
      new Set(
        appointments.map((a) => startOfDay(new Date(a.scheduled_at)).getTime()),
      ),
    [appointments],
  );

  const dayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => sameDay(new Date(a.scheduled_at), selected))
        .sort(
          (a, b) =>
            new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
        ),
    [appointments, selected],
  );

  function goMonth(delta: number) {
    const next = new Date(
      monthCursor.getFullYear(),
      monthCursor.getMonth() + delta,
      1,
    );
    setMonthCursor(next);
    // Land on today if it's the current month, otherwise the 1st.
    setSelected(sameMonth(next, today) ? today : next);
  }

  function goToday() {
    setMonthCursor(firstOfMonth(today));
    setSelected(today);
  }

  return (
    <div className="space-y-3">
      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goMonth(-1)}
            aria-label={t("calendar.previous")}
            className="flex size-8 items-center justify-center rounded-lg border transition-colors active:bg-muted/50"
          >
            <ChevronLeft className="size-4 rtl:rotate-180" />
          </button>
          <span className="min-w-32 text-center font-heading text-base font-semibold capitalize">
            {fmtMonth.format(monthCursor)}
          </span>
          <button
            type="button"
            onClick={() => goMonth(1)}
            aria-label={t("calendar.next")}
            className="flex size-8 items-center justify-center rounded-lg border transition-colors active:bg-muted/50"
          >
            <ChevronRight className="size-4 rtl:rotate-180" />
          </button>
        </div>
        <button
          type="button"
          onClick={goToday}
          className="rounded-lg border px-3 py-1 text-xs font-medium transition-colors active:bg-muted/50"
        >
          {t("calendar.today")}
        </button>
      </div>

      {/* Day strip for the month */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {monthDays.map((d) => {
          const isSel = sameDay(d, selected);
          const isToday = sameDay(d, today);
          const has = apptDays.has(d.getTime());
          return (
            <button
              key={d.getTime()}
              ref={isSel ? selectedRef : undefined}
              type="button"
              onClick={() => setSelected(d)}
              className={cn(
                "flex min-w-12 shrink-0 flex-col items-center gap-1 rounded-xl border px-2 py-2 transition-colors",
                isSel
                  ? "border-transparent bg-primary text-primary-foreground"
                  : isToday
                    ? "border-primary/40 bg-card"
                    : "bg-card active:bg-muted/50",
              )}
            >
              <span
                className={cn(
                  "text-[0.65rem] uppercase",
                  isSel ? "opacity-90" : "text-muted-foreground",
                )}
              >
                {fmtWeekday.format(d)}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {fmtDay.format(d)}
              </span>
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  has
                    ? isSel
                      ? "bg-primary-foreground"
                      : "bg-primary"
                    : "bg-transparent",
                )}
              />
            </button>
          );
        })}
      </div>

      {/* Selected day's appointments */}
      {dayAppointments.length === 0 ? (
        <EmptyState icon={CalendarDays} title={t("noneOnDay")} />
      ) : (
        <ul className="space-y-2">
          {dayAppointments.map((a) => {
            const color = appointmentStatusHex[a.status];
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onSelect(a)}
                  style={{ borderInlineStartColor: color }}
                  className="flex w-full items-start gap-3 rounded-xl border border-s-4 bg-card p-3.5 text-start shadow-sm transition-colors active:bg-muted/40"
                >
                  <div className="flex w-14 shrink-0 flex-col items-center">
                    <span
                      className="text-sm font-bold tabular-nums"
                      style={{ color }}
                    >
                      {fmtTime.format(new Date(a.scheduled_at))}
                    </span>
                    <span className="text-[0.65rem] text-muted-foreground">
                      {a.duration_min} {tc("minutes")}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">
                        {a.clients?.name ?? "—"}
                      </span>
                      <Badge
                        className={cn("shrink-0", appointmentStatusStyle[a.status])}
                      >
                        {t(`status.${a.status}`)}
                      </Badge>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {a.treatment?.[`name_${locale}`] ?? "—"}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
