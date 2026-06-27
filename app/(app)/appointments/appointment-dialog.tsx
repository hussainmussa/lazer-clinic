"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  BellRing,
  CalendarClock,
  ChevronRight,
  Clock,
  Loader2,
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
import {
  rescheduleAppointment,
  sendAppointmentReminder,
  updateAppointmentStatus,
} from "./actions";
import { translateNote } from "@/app/actions/translate";

// Cache translated notes across opens so we don't re-hit the API. Keyed by
// `${appointmentId}:${locale}`; lives for the page session.
const noteTranslationCache = new Map<string, string>();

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
  const [noteText, setNoteText] = useState("");
  const [noteLoading, setNoteLoading] = useState(false);

  useEffect(() => {
    if (appointment) setWhen(toLocalInput(appointment.scheduled_at));
  }, [appointment]);

  // Show the bot-written intake notes in the staff member's language. English UI
  // shows the original; HE/AR auto-translate (cached per appointment+locale).
  useEffect(() => {
    const notes = appointment?.notes;
    if (!notes) {
      setNoteText("");
      return;
    }
    if (locale === "en") {
      setNoteText(notes);
      return;
    }
    const cacheKey = `${appointment!.id}:${locale}`;
    const cached = noteTranslationCache.get(cacheKey);
    if (cached !== undefined) {
      setNoteText(cached);
      return;
    }
    let cancelled = false;
    setNoteLoading(true);
    translateNote(notes, locale)
      .then((out) => {
        noteTranslationCache.set(cacheKey, out);
        if (!cancelled) setNoteText(out);
      })
      .catch(() => {
        if (!cancelled) setNoteText(notes);
      })
      .finally(() => {
        if (!cancelled) setNoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appointment, locale]);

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

  function runReminder() {
    startTransition(async () => {
      const result = await sendAppointmentReminder(appointment!.id);
      if (result.error) {
        toast.error(t("reminderFailed"));
        return;
      }
      toast.success(t("reminderSent"));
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

        {/* Client identity header — tap the client to open their page. */}
        <div className="flex items-center gap-2 rounded-xl border bg-muted/40 p-2">
          <Link
            href={`/clients/${appointment.client_id}`}
            className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 transition-colors hover:bg-muted"
          >
            <Avatar size="lg">
              <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
                {appointment.clients?.name ? initials(clientName) : "?"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium group-hover:underline">
                {clientName}
              </p>
              {appointment.clients?.phone ? (
                <p
                  dir="ltr"
                  className="truncate text-start text-xs text-muted-foreground"
                >
                  {appointment.clients.phone}
                </p>
              ) : null}
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
          </Link>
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
            <div className="flex items-start justify-between gap-4">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <StickyNote className="size-4 shrink-0" />
                {t("notes")}
              </dt>
              <dd className="min-w-0 text-end font-medium">
                {noteLoading ? (
                  <Loader2 className="ms-auto size-4 animate-spin text-muted-foreground" />
                ) : (
                  <>
                    <span className="whitespace-pre-wrap">{noteText}</span>
                    {locale !== "en" ? (
                      <span className="mt-0.5 block text-[0.7rem] font-normal text-muted-foreground/70">
                        {t("autoTranslated")}
                      </span>
                    ) : null}
                  </>
                )}
              </dd>
            </div>
          ) : null}
        </dl>

        {status === "booked" || status === "confirmed" ? (
          <div className="border-t pt-4">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={runReminder}
              disabled={pending}
            >
              <BellRing className="size-4" />
              {t("sendReminder")}
            </Button>
          </div>
        ) : null}

        {!isClosed ? (
          <div className="grid gap-2 border-t pt-4">
            <Label htmlFor="reschedule-at">{t("reschedule")}</Label>
            {/* datetime-local stays LTR (clock/calendar are LTR by nature) and
                the button sits full-width below, so it's easy to use in RTL. */}
            <Input
              id="reschedule-at"
              type="datetime-local"
              dir="ltr"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              className="w-full"
            />
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={runReschedule}
              disabled={pending}
            >
              {t("reschedule")}
            </Button>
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
