"use client";

import { useMemo, useState } from "react";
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
import { EmptyState } from "@/components/shared/empty-state";
import { appointmentStatusStyle } from "@/lib/status-styles";
import { formatDateTime } from "@/lib/format";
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
    <Tabs defaultValue="calendar" className="gap-4">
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

      <TabsContent value="calendar">
        {appointments.length === 0 ? (
          <EmptyState icon={CalendarDays} title={t("empty")} />
        ) : (
          <AppointmentCalendar appointments={filtered} onSelect={setSelected} />
        )}
      </TabsContent>

      <TabsContent value="list">
        {filtered.length === 0 ? (
          <EmptyState icon={List} title={t("emptyList")} />
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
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
                      {a.clients?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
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
