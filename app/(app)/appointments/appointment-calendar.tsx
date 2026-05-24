"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import {
  Calendar,
  dateFnsLocalizer,
  Views,
  type Event,
} from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enUS, he, ar } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import type { AppointmentStatus, Locale } from "@/types/database";
import type { AppointmentRow } from "./page";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales: { en: enUS, he, ar },
});

const statusColor: Record<AppointmentStatus, string> = {
  booked: "#3b82f6",
  confirmed: "#10b981",
  completed: "#6b7280",
  cancelled: "#ef4444",
  no_show: "#f59e0b",
};

interface CalEvent extends Event {
  resource: AppointmentRow;
}

export function AppointmentCalendar({
  appointments,
  onSelect,
}: {
  appointments: AppointmentRow[];
  onSelect: (appointment: AppointmentRow) => void;
}) {
  const locale = useLocale() as Locale;

  const events = useMemo<CalEvent[]>(
    () =>
      appointments.map((a) => {
        const start = new Date(a.scheduled_at);
        return {
          title: a.clients?.name ?? a.treatment?.[`name_${locale}`] ?? "—",
          start,
          end: new Date(start.getTime() + a.duration_min * 60_000),
          resource: a,
        };
      }),
    [appointments, locale],
  );

  return (
    <div className="h-[72vh] rounded-xl border bg-card p-2 text-sm [&_.rbc-toolbar_button]:cursor-pointer">
      <Calendar<CalEvent>
        localizer={localizer}
        culture={locale}
        rtl={locale !== "en"}
        events={events}
        startAccessor="start"
        endAccessor="end"
        defaultView={Views.WEEK}
        views={[Views.MONTH, Views.WEEK, Views.DAY, Views.AGENDA]}
        popup
        onSelectEvent={(event) => onSelect(event.resource)}
        eventPropGetter={(event) => ({
          style: {
            backgroundColor: statusColor[event.resource.status],
            borderColor: statusColor[event.resource.status],
          },
        })}
        style={{ height: "100%" }}
      />
    </div>
  );
}
