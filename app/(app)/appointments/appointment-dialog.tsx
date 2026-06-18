"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarClock,
  Clock,
  Sparkles,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { appointmentStatusStyle } from "@/lib/status-styles";
import { formatDateTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentStatus, Locale } from "@/types/database";
import type { AppointmentRow } from "./page";
import { rescheduleAppointment, updateAppointmentStatus } from "./actions";

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function AppointmentDialog({
  appointment,
  onOpenChange,
}: {
  appointment: AppointmentRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("appointments");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [when, setWhen] = useState("");

  useEffect(() => {
    if (appointment) setWhen(toLocalInput(appointment.scheduled_at));
  }, [appointment]);

  if (!appointment) {
    return <Dialog open={false} onOpenChange={onOpenChange} />;
  }

  const { status } = appointment;
  const isClosed = status === "cancelled" || status === "completed";
  const clientName = appointment.clients?.name ?? "—";

  function runStatus(next: AppointmentStatus) {
    startTransition(async () => {
      const result = await updateAppointmentStatus(appointment!.id, next);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("updated"));
      onOpenChange(false);
      router.refresh();
    });
  }

  function runReschedule() {
    if (!when) return;
    startTransition(async () => {
      const result = await rescheduleAppointment(appointment!.id, when);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("updated"));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("details")}</DialogTitle>
        </DialogHeader>

        {/* Client identity header */}
        <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
          <Avatar size="lg">
            <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
              {appointment.clients?.name ? initials(clientName) : "?"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{clientName}</p>
            {appointment.clients?.phone ? (
              <p
                dir="ltr"
                className="truncate text-start text-xs text-muted-foreground"
              >
                {appointment.clients.phone}
              </p>
            ) : null}
          </div>
          <Badge className={cn("shrink-0", appointmentStatusStyle[status])}>
            {t(`status.${status}`)}
          </Badge>
        </div>

        <dl className="grid gap-3 text-sm">
          <Row
            icon={CalendarClock}
            label={t("time")}
            value={formatDateTime(appointment.scheduled_at, locale)}
          />
          <Row
            icon={Clock}
            label={t("duration")}
            value={`${appointment.duration_min} ${tc("minutes")}`}
          />
          <Row
            icon={Sparkles}
            label={t("treatment")}
            value={appointment.treatment?.[`name_${locale}`] ?? "—"}
          />
          {appointment.notes ? (
            <Row icon={StickyNote} label={t("notes")} value={appointment.notes} />
          ) : null}
        </dl>

        {!isClosed ? (
          <div className="grid gap-2 border-t pt-4">
            <Label htmlFor="reschedule-at">{t("reschedule")}</Label>
            <div className="flex gap-2">
              <Input
                id="reschedule-at"
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={runReschedule}
                disabled={pending}
              >
                {t("reschedule")}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          {status === "booked" ? (
            <Button
              variant="outline"
              onClick={() => runStatus("confirmed")}
              disabled={pending}
            >
              {t("confirm")}
            </Button>
          ) : null}
          {status === "booked" || status === "confirmed" ? (
            <Button onClick={() => runStatus("completed")} disabled={pending}>
              {t("markComplete")}
            </Button>
          ) : null}
          {!isClosed ? (
            <Button
              variant="destructive"
              onClick={() => runStatus("cancelled")}
              disabled={pending}
            >
              {t("cancel")}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-4 shrink-0" />
        {label}
      </dt>
      <dd className="text-end font-medium">{value}</dd>
    </div>
  );
}
