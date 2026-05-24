"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { appointmentStatusStyle } from "@/lib/status-styles";
import { formatDateTime } from "@/lib/format";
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
          <DialogTitle className="flex items-center gap-2">
            {t("details")}
            <Badge className={cn(appointmentStatusStyle[status])}>
              {t(`status.${status}`)}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <dl className="grid gap-3 text-sm">
          <Row label={t("client")} value={appointment.clients?.name ?? "—"} />
          <Row
            label={t("time")}
            value={formatDateTime(appointment.scheduled_at, locale)}
          />
          <Row
            label={t("treatment")}
            value={appointment.treatment?.[`name_${locale}`] ?? "—"}
          />
          {appointment.notes ? (
            <Row label={t("notes")} value={appointment.notes} />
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end font-medium">{value}</dd>
    </div>
  );
}
