"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarDays,
  FileText,
  NotebookPen,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { appointmentStatusStyle } from "@/lib/status-styles";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentStatus, Locale, SessionNote } from "@/types/database";
import {
  deleteSessionNote,
  upsertSessionNote,
  type SessionNoteInput,
} from "./session-notes-actions";

export interface SessionRow {
  id: string;
  status: AppointmentStatus;
  scheduled_at: string;
  duration_min: number;
  treatment_id: string | null;
  treatmentName: string;
}

type NoteFields = Pick<
  SessionNote,
  | "note"
  | "area_treated"
  | "device_settings"
  | "skin_reaction"
  | "aftercare"
  | "next_guidance"
>;

const FIELD_KEYS: (keyof NoteFields)[] = [
  "note",
  "area_treated",
  "device_settings",
  "skin_reaction",
  "aftercare",
  "next_guidance",
];

export function SessionHistory({
  clientId,
  sessions,
  notesByAppointment,
  canWrite,
}: {
  clientId: string;
  sessions: SessionRow[];
  notesByAppointment: Record<string, SessionNote>;
  canWrite: boolean;
}) {
  const t = useTranslations("sessionNotes");
  const tAppt = useTranslations("appointments");
  const locale = useLocale() as Locale;

  if (sessions.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <EmptyState
            icon={CalendarDays}
            title={t("noSessions")}
            className="border-0 py-6"
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <ul className="divide-y">
          {sessions.map((s) => {
            const note = notesByAppointment[s.id];
            return (
              <li key={s.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {s.treatmentName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDateTime(s.scheduled_at, locale)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge className={cn(appointmentStatusStyle[s.status])}>
                      {tAppt(`status.${s.status}`)}
                    </Badge>
                    {canWrite ? (
                      <SessionNoteDialog
                        clientId={clientId}
                        session={s}
                        note={note ?? null}
                      />
                    ) : null}
                  </div>
                </div>

                {note ? (
                  <SessionNoteView note={note} />
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("noNote")}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function SessionNoteView({ note }: { note: SessionNote }) {
  const t = useTranslations("sessionNotes");
  const rows = FIELD_KEYS.map((k) => [k, note[k]] as const).filter(
    ([, v]) => Boolean(v),
  );
  if (rows.length === 0) return null;

  return (
    <dl className="mt-3 space-y-2 rounded-lg bg-muted/50 px-3 py-2.5">
      {rows.map(([k, v]) => (
        <div key={k} className="space-y-0.5">
          <dt className="text-xs font-medium text-muted-foreground">
            {t(`field.${k}`)}
          </dt>
          <dd className="text-sm whitespace-pre-wrap">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function SessionNoteDialog({
  clientId,
  session,
  note,
}: {
  clientId: string;
  session: SessionRow;
  note: SessionNote | null;
}) {
  const t = useTranslations("sessionNotes");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const [values, setValues] = useState<Record<keyof NoteFields, string>>(() =>
    initialValues(note),
  );

  function reset() {
    setValues(initialValues(note));
  }

  function set(key: keyof NoteFields, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input: SessionNoteInput = {
      appointment_id: session.id,
      treatment_id: session.treatment_id,
      session_date: session.scheduled_at.slice(0, 10),
    };
    for (const k of FIELD_KEYS) input[k] = values[k].trim() || null;

    startTransition(async () => {
      const res = await upsertSessionNote(clientId, input);
      if (res.error) {
        toast.error(res.error === "empty" ? t("emptyError") : res.error);
        return;
      }
      toast.success(t("saved"));
      setOpen(false);
      router.refresh();
    });
  }

  function onDelete() {
    if (!note) return;
    startTransition(async () => {
      const res = await deleteSessionNote(note.id, clientId);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(t("deleted"));
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
        else setValues(initialValues(note));
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            {note ? <Pencil /> : <NotebookPen />}
            {note ? t("edit") : t("add")}
          </Button>
        }
      />
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-4 text-brand" />
            {t("dialogTitle")}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          {FIELD_KEYS.map((k) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={`sn-${k}`}>{t(`field.${k}`)}</Label>
              <Textarea
                id={`sn-${k}`}
                rows={k === "note" ? 3 : 2}
                value={values[k]}
                onChange={(e) => set(k, e.target.value)}
                placeholder={t(`placeholder.${k}`)}
              />
            </div>
          ))}

          <DialogFooter className="items-center justify-between gap-2 sm:justify-between">
            {note ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                disabled={pending}
                onClick={onDelete}
              >
                <Trash2 />
                {tc("delete")}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <DialogClose render={<Button variant="outline" type="button" />}>
                {tc("cancel")}
              </DialogClose>
              <Button type="submit" disabled={pending}>
                {pending ? tc("saving") : tc("save")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function initialValues(
  note: SessionNote | null,
): Record<keyof NoteFields, string> {
  return {
    note: note?.note ?? "",
    area_treated: note?.area_treated ?? "",
    device_settings: note?.device_settings ?? "",
    skin_reaction: note?.skin_reaction ?? "",
    aftercare: note?.aftercare ?? "",
    next_guidance: note?.next_guidance ?? "",
  };
}
