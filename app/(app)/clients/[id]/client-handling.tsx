"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import type {
  FollowUp,
  Locale,
  PipelineStage,
  TreatmentCourse,
} from "@/types/database";
import {
  adjustCourseSessions,
  createCourse,
  createFollowUp,
  deleteCourse,
  deleteFollowUp,
  setClientOwner,
  setClientPipelineStage,
  setFollowUpDone,
} from "./handling-actions";

const STAGES: PipelineStage[] = [
  "lead",
  "consult",
  "active",
  "maintenance",
  "dormant",
];

const STAGE_STYLE: Record<PipelineStage, string> = {
  lead: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  consult:
    "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  active:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  maintenance:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  dormant: "bg-muted text-muted-foreground",
};

type StaffLite = { id: string; full_name: string };
type TreatmentLite = {
  id: string;
  name_en: string;
  name_he: string;
  name_ar: string;
};
type CourseRow = TreatmentCourse & { treatmentName: string };

export function ClientHandling({
  clientId,
  assignedTo,
  pipelineStage,
  staff,
  treatments,
  courses,
  followUps,
}: {
  clientId: string;
  assignedTo: string | null;
  pipelineStage: PipelineStage;
  staff: StaffLite[];
  treatments: TreatmentLite[];
  courses: CourseRow[];
  followUps: FollowUp[];
}) {
  const t = useTranslations("handling");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      if (res?.error) toast.error(res.error);
      else {
        toast.success(t("saved"));
        router.refresh();
      }
    });

  const ownerItems = useMemo<Record<string, string>>(() => {
    const m: Record<string, string> = { unassigned: t("unassigned") };
    for (const s of staff) m[s.id] = s.full_name;
    return m;
  }, [staff, t]);

  const stageItems = useMemo<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const s of STAGES) m[s] = t(`stage.${s}`);
    return m;
  }, [t]);

  return (
    <div className="space-y-4">
      {/* Owner + pipeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserRound className="size-4 text-brand" />
            {t("ownership")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">{t("owner")}</label>
            <Select
              value={assignedTo ?? "unassigned"}
              items={ownerItems}
              onValueChange={(v) => {
                if (!v) return;
                run(() => setClientOwner(clientId, v === "unassigned" ? null : v));
              }}
            >
              <SelectTrigger disabled={pending}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">{t("unassigned")}</SelectItem>
                {staff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">
              {t("pipeline")}
            </label>
            <Select
              value={pipelineStage}
              items={stageItems}
              onValueChange={(v) => {
                if (!v) return;
                run(() => setClientPipelineStage(clientId, v as PipelineStage));
              }}
            >
              <SelectTrigger disabled={pending}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAGES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(`stage.${s}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Treatment courses */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("courses")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <CourseForm
            treatments={treatments}
            locale={locale}
            pending={pending}
            onCreate={(input) => run(() => createCourse(clientId, input))}
          />
          {courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noCourses")}</p>
          ) : (
            <ul className="space-y-3">
              {courses.map((c) => {
                const pct = Math.round(
                  (c.completed_sessions / c.total_sessions) * 100,
                );
                return (
                  <li key={c.id} className="rounded-xl border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">
                        {c.treatmentName}
                      </span>
                      <Badge
                        className={cn(
                          c.status === "completed"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "bg-accent text-accent-foreground",
                        )}
                      >
                        {t(`courseStatus.${c.status}`)}
                      </Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="bg-brand-gradient h-full rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {t("sessionsOf", {
                          done: c.completed_sessions,
                          total: c.total_sessions,
                        })}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("undoSession")}
                        disabled={pending || c.completed_sessions <= 0}
                        onClick={() =>
                          run(() => adjustCourseSessions(c.id, clientId, -1))
                        }
                      >
                        <Minus />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          pending || c.completed_sessions >= c.total_sessions
                        }
                        onClick={() =>
                          run(() => adjustCourseSessions(c.id, clientId, 1))
                        }
                      >
                        <Plus />
                        {t("logSession")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tc("delete")}
                        disabled={pending}
                        onClick={() => run(() => deleteCourse(c.id, clientId))}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Follow-ups */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("followUps")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <FollowUpForm
            pending={pending}
            onCreate={(input) => run(() => createFollowUp(clientId, input))}
          />
          {followUps.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noFollowUps")}</p>
          ) : (
            <ul className="space-y-2">
              {followUps.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center gap-3 rounded-lg border px-3 py-2"
                >
                  <Button
                    variant={f.done ? "secondary" : "outline"}
                    size="icon-sm"
                    aria-label={f.done ? t("reopen") : t("markDone")}
                    disabled={pending}
                    onClick={() =>
                      run(() => setFollowUpDone(f.id, clientId, !f.done))
                    }
                  >
                    {f.done ? <RotateCcw /> : <Check />}
                  </Button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-sm",
                        f.done && "text-muted-foreground line-through",
                      )}
                    >
                      {f.title}
                    </p>
                    {f.due_date ? (
                      <p className="text-xs text-muted-foreground">
                        {t("due", { date: formatDate(f.due_date, locale) })}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={tc("delete")}
                    disabled={pending}
                    onClick={() => run(() => deleteFollowUp(f.id, clientId))}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CourseForm({
  treatments,
  locale,
  pending,
  onCreate,
}: {
  treatments: TreatmentLite[];
  locale: Locale;
  pending: boolean;
  onCreate: (input: {
    treatment_id: string;
    total_sessions: number;
    interval_weeks?: number | null;
  }) => void;
}) {
  const t = useTranslations("handling");
  const [treatmentId, setTreatmentId] = useState("");
  const [total, setTotal] = useState("6");
  const [interval, setInterval] = useState("");

  const items = useMemo<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const tr of treatments) m[tr.id] = tr[`name_${locale}`];
    return m;
  }, [treatments, locale]);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-1.5">
        <label className="text-xs text-muted-foreground">
          {t("selectTreatment")}
        </label>
        <Select
          value={treatmentId}
          items={items}
          onValueChange={(v) => setTreatmentId(v ?? "")}
        >
          <SelectTrigger>
            <SelectValue placeholder={t("selectTreatment")} />
          </SelectTrigger>
          <SelectContent>
            {treatments.map((tr) => (
              <SelectItem key={tr.id} value={tr.id}>
                {tr[`name_${locale}`]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="w-20 space-y-1.5">
        <label className="text-xs text-muted-foreground">{t("sessions")}</label>
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          value={total}
          onChange={(e) => setTotal(e.target.value)}
        />
      </div>
      <div className="w-24 space-y-1.5">
        <label className="text-xs text-muted-foreground">{t("everyWeeks")}</label>
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          value={interval}
          onChange={(e) => setInterval(e.target.value)}
          placeholder="—"
        />
      </div>
      <Button
        disabled={pending || !treatmentId}
        onClick={() =>
          onCreate({
            treatment_id: treatmentId,
            total_sessions: Number.parseInt(total, 10) || 1,
            interval_weeks: interval ? Number.parseInt(interval, 10) : null,
          })
        }
      >
        <Plus />
        {t("addCourse")}
      </Button>
    </div>
  );
}

function FollowUpForm({
  pending,
  onCreate,
}: {
  pending: boolean;
  onCreate: (input: { title: string; due_date?: string | null }) => void;
}) {
  const t = useTranslations("handling");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");

  function submit() {
    if (!title.trim()) return;
    onCreate({ title, due_date: due || null });
    setTitle("");
    setDue("");
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-1.5">
        <label className="text-xs text-muted-foreground">
          {t("followUpTitle")}
        </label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder={t("followUpPlaceholder")}
        />
      </div>
      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground">{t("dueDate")}</label>
        <Input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      </div>
      <Button disabled={pending || !title.trim()} onClick={submit}>
        <Plus />
        {t("addFollowUp")}
      </Button>
    </div>
  );
}
