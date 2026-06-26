"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Calendar,
  dateFnsLocalizer,
  Views,
  type Event,
  type View,
} from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enUS, he, ar } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { appointmentStatusHex } from "@/lib/status-styles";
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

/** Event body — customer name on top, treatment underneath. */
function EventBlock({ event }: { event: CalEvent }) {
  return (
    <div className="flex h-full flex-col justify-start overflow-hidden px-0.5 leading-tight">
      <span
        className="truncate text-[0.78rem] font-semibold"
        title={event.title as string}
      >
        {event.title as string}
      </span>
      {event.treatmentLabel ? (
        <span
          className="truncate text-[0.68rem] opacity-90"
          title={event.treatmentLabel}
        >
          {event.treatmentLabel}
        </span>
      ) : null}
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
        components={{ event: EventBlock }}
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
          const cancelled = event.resource.status === "cancelled";
          return {
            style: {
              // Soft pastel tint + a solid accent bar on the leading edge.
              backgroundColor: `${color}24`,
              borderInlineStart: `3px solid ${color}`,
              color: "var(--foreground)",
              opacity: cancelled ? 0.6 : 1,
              textDecoration: cancelled ? "line-through" : undefined,
            },
          };
        }}
        style={{ height: "100%" }}
      />
    </div>
  );
}
