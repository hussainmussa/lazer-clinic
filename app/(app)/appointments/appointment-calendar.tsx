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

/** Compact event body — client name on top, treatment underneath. */
function EventBlock({ event }: { event: CalEvent }) {
  return (
    <div className="flex flex-col overflow-hidden leading-tight">
      <span className="truncate font-medium">{event.title as string}</span>
      {event.treatmentLabel ? (
        <span className="truncate text-[0.7rem] opacity-90">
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
    <div className="h-[72vh] rounded-xl border bg-card p-2 text-sm [&_.rbc-event]:rounded-md [&_.rbc-event]:border-0 [&_.rbc-event]:px-1.5 [&_.rbc-event]:py-0.5 [&_.rbc-event]:shadow-sm [&_.rbc-toolbar_button]:cursor-pointer">
      <Calendar<CalEvent>
        localizer={localizer}
        culture={locale}
        rtl={locale !== "en"}
        events={events}
        components={{ event: EventBlock }}
        startAccessor="start"
        endAccessor="end"
        defaultView={Views.WEEK}
        views={[Views.MONTH, Views.WEEK, Views.DAY]}
        popup
        onSelectEvent={(event) => onSelect(event.resource)}
        eventPropGetter={(event) => {
          const color = appointmentStatusHex[event.resource.status];
          const cancelled = event.resource.status === "cancelled";
          return {
            style: {
              backgroundColor: color,
              borderColor: color,
              opacity: cancelled ? 0.55 : 1,
              textDecoration: cancelled ? "line-through" : undefined,
            },
          };
        }}
        style={{ height: "100%" }}
      />
    </div>
  );
}
