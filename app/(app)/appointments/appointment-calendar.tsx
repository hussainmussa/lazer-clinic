"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Calendar,
  dateFnsLocalizer,
  Views,
  type Event,
  type View,
  type ToolbarProps,
} from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enUS, he, ar } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { appointmentStatusHex } from "@/lib/status-styles";
import { cn } from "@/lib/utils";
import type { Locale } from "@/types/database";
import type { AppointmentRow } from "./page";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales: { en: enUS, he, ar },
});

interface CalEvent extends Event {
  resource: AppointmentRow;
  treatmentLabel: string;
}

/** Event body. Short slots (15–20 min) have no room for two lines, so they show
 *  just the client name on one centered line rather than clipping both. Longer
 *  slots get the name as the hero with the treatment underneath. */
function EventBlock({ event }: { event: CalEvent }) {
  const short = (event.resource.duration_min ?? 30) < 30;
  const name = event.title as string;

  if (short) {
    return (
      <div className="flex h-full items-center overflow-hidden">
        <span className="truncate text-[0.78rem] font-semibold text-foreground" title={name}>
          {name}
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-start gap-px overflow-hidden leading-snug">
      <span
        className="truncate text-[0.82rem] font-semibold text-foreground"
        title={name}
      >
        {name}
      </span>
      {event.treatmentLabel ? (
        <span
          className="truncate text-[0.7rem] text-foreground/65"
          title={event.treatmentLabel}
        >
          {event.treatmentLabel}
        </span>
      ) : null}
    </div>
  );
}

/** Custom toolbar: a centered range label, chevron prev/next + Today on one
 *  side, and a segmented day/week/month switcher on the other. Replaces
 *  react-big-calendar's plain text buttons. */
function CalendarToolbar({
  label,
  view,
  views,
  onView,
  onNavigate,
}: ToolbarProps<CalEvent>) {
  const t = useTranslations("appointments.calendar");
  const viewList = (Array.isArray(views) ? views : Object.keys(views)) as View[];

  return (
    <div className="mb-3 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
      {/* Navigation: prev · today · next */}
      <div className="inline-flex items-center gap-0.5 rounded-xl border bg-card p-1 shadow-sm">
        <button
          type="button"
          onClick={() => onNavigate("PREV")}
          aria-label={t("previous")}
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="size-4 rtl:rotate-180" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate("TODAY")}
          className="rounded-lg px-3 py-1 text-sm font-medium transition-colors hover:bg-muted"
        >
          {t("today")}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("NEXT")}
          aria-label={t("next")}
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronRight className="size-4 rtl:rotate-180" />
        </button>
      </div>

      {/* Range label */}
      <span className="order-first font-heading text-base font-semibold sm:order-none">
        {label}
      </span>

      {/* View switcher */}
      <div className="inline-flex items-center gap-0.5 rounded-xl border bg-card p-1 shadow-sm">
        {viewList.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onView(v)}
            className={cn(
              "rounded-lg px-3 py-1 text-sm font-medium transition-colors",
              view === v
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AppointmentCalendar({
  appointments,
  onSelect,
}: {
  appointments: AppointmentRow[];
  onSelect: (appointment: AppointmentRow) => void;
}) {
  const locale = useLocale() as Locale;
  const tc = useTranslations("appointments.calendar");

  // Week view is unusable on a phone — open on Day there and offer only
  // Day/Month (drop the cramped Week button). Controlled so the toolbar still
  // switches views.
  const [view, setView] = useState<View>(Views.WEEK);
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    setIsMobile(mobile);
    if (mobile) setView(Views.DAY);
  }, []);
  const views = useMemo<View[]>(
    () =>
      isMobile
        ? [Views.DAY, Views.MONTH]
        : [Views.MONTH, Views.WEEK, Views.DAY],
    [isMobile],
  );

  // Localize react-big-calendar's built-in toolbar / labels.
  const messages = useMemo(
    () => ({
      previous: tc("previous"),
      next: tc("next"),
      today: tc("today"),
      month: tc("month"),
      week: tc("week"),
      day: tc("day"),
      agenda: tc("agenda"),
      showMore: (count: number) => tc("more", { count }),
    }),
    [tc],
  );

  // Limit the day/week grid to clinic-ish hours so it isn't a wall of empty
  // night-time rows (only the time-of-day is used, not the date).
  const { min, max } = useMemo(() => {
    const min = new Date();
    min.setHours(8, 0, 0, 0);
    const max = new Date();
    max.setHours(20, 0, 0, 0);
    return { min, max };
  }, []);

  const events = useMemo<CalEvent[]>(
    () =>
      appointments.map((a) => {
        const start = new Date(a.scheduled_at);
        const treatmentLabel = a.treatment?.[`name_${locale}`] ?? "";
        return {
          title: a.clients?.name ?? (treatmentLabel || "—"),
          start,
          end: new Date(start.getTime() + a.duration_min * 60_000),
          resource: a,
          treatmentLabel,
        };
      }),
    [appointments, locale],
  );

  return (
    <div className="h-[72vh] rounded-xl border bg-card p-2 text-sm sm:p-3">
      <Calendar<CalEvent>
        localizer={localizer}
        culture={locale}
        rtl={locale !== "en"}
        events={events}
        components={{ event: EventBlock, toolbar: CalendarToolbar }}
        messages={messages}
        startAccessor="start"
        endAccessor="end"
        view={view}
        onView={setView}
        views={views}
        min={min}
        max={max}
        popup
        onSelectEvent={(event) => onSelect(event.resource)}
        eventPropGetter={(event) => {
          const color = appointmentStatusHex[event.resource.status];
          const short = (event.resource.duration_min ?? 30) < 30;
          return {
            className: short ? "rbc-event--compact" : undefined,
            style: {
              // Soft pastel tint + a solid accent bar on the leading edge.
              backgroundColor: `${color}24`,
              borderInlineStart: `3px solid ${color}`,
              color: "var(--foreground)",
            },
          };
        }}
        style={{ height: "100%" }}
      />
    </div>
  );
}
