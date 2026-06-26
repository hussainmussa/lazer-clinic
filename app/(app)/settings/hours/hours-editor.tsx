"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { saveWeeklyHours, addClosure, deleteClosure } from "./actions";
import type { Closure, DayHours } from "@/lib/clinic-hours";

/** Localised weekday name (Jan 7 2024 is a Sunday = weekday 0). */
function dayName(weekday: number, locale: string): string {
  const d = new Date(Date.UTC(2024, 0, 7 + weekday));
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(d);
}

export function HoursEditor({
  hours,
  closures,
}: {
  hours: DayHours[];
  closures: Closure[];
}) {
  const t = useTranslations("schedule");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const [rows, setRows] = useState<DayHours[]>(
    [...hours].sort((a, b) => a.weekday - b.weekday),
  );
  const [savingHours, startSaveHours] = useTransition();

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [closed, setClosed] = useState(true);
  const [cOpen, setCOpen] = useState("09:00");
  const [cClose, setCClose] = useState("18:00");
  const [reason, setReason] = useState("");
  const [adding, startAdd] = useTransition();
  const [deleting, startDelete] = useTransition();

  function updateRow(weekday: number, patch: Partial<DayHours>) {
    setRows((rs) => rs.map((r) => (r.weekday === weekday ? { ...r, ...patch } : r)));
  }

  function onSaveHours() {
    startSaveHours(async () => {
      const res = await saveWeeklyHours(rows);
      if (res.error) return void toast.error(res.error);
      toast.success(t("hoursSaved"));
      router.refresh();
    });
  }

  function onAddClosure() {
    if (!start) return void toast.error(t("startDate"));
    startAdd(async () => {
      const res = await addClosure({
        start_date: start,
        end_date: end || start,
        closed,
        open_time: cOpen,
        close_time: cClose,
        reason,
      });
      if (res.error) return void toast.error(res.error);
      toast.success(t("closureAdded"));
      setStart("");
      setEnd("");
      setReason("");
      setClosed(true);
      router.refresh();
    });
  }

  function onDelete(id: string) {
    startDelete(async () => {
      const res = await deleteClosure(id);
      if (res.error) return void toast.error(res.error);
      toast.success(t("closureDeleted"));
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Weekly hours */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("weeklyHours")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.map((r) => (
            <div key={r.weekday} className="flex flex-wrap items-center gap-3">
              <span className="w-28 text-sm font-medium">
                {dayName(r.weekday, locale)}
              </span>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch
                  checked={r.is_open}
                  onCheckedChange={(v) => updateRow(r.weekday, { is_open: v })}
                />
                {r.is_open ? t("open") : t("closed")}
              </label>
              {r.is_open ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="time"
                    value={r.open_time}
                    onChange={(e) => updateRow(r.weekday, { open_time: e.target.value })}
                    className="w-28"
                    dir="ltr"
                  />
                  <span className="text-muted-foreground">–</span>
                  <Input
                    type="time"
                    value={r.close_time}
                    onChange={(e) => updateRow(r.weekday, { close_time: e.target.value })}
                    className="w-28"
                    dir="ltr"
                  />
                </div>
              ) : null}
            </div>
          ))}
          <Button onClick={onSaveHours} disabled={savingHours}>
            {t("saveHours")}
          </Button>
        </CardContent>
      </Card>

      {/* Days off & special hours */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("closures")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {closures.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noClosures")}</p>
          ) : (
            <ul className="space-y-2">
              {closures.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium" dir="ltr">
                      {c.start_date === c.end_date
                        ? c.start_date
                        : `${c.start_date} → ${c.end_date}`}
                    </span>
                    <span className="ms-2 text-muted-foreground">
                      {c.open_time && c.close_time
                        ? `${c.open_time}–${c.close_time}`
                        : t("fullyClosed")}
                      {c.reason ? ` · ${c.reason}` : ""}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0 text-destructive hover:text-destructive"
                    onClick={() => onDelete(c.id)}
                    disabled={deleting}
                    aria-label={tc("delete")}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-3 rounded-lg border border-dashed p-3">
            <div className="flex flex-wrap gap-3">
              <div className="space-y-1">
                <Label className="text-xs">{t("startDate")}</Label>
                <Input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("endDate")}</Label>
                <Input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={closed} onCheckedChange={setClosed} />
              {closed ? t("fullyClosed") : t("customHours")}
            </label>
            {!closed ? (
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={cOpen}
                  onChange={(e) => setCOpen(e.target.value)}
                  className="w-28"
                  dir="ltr"
                />
                <span className="text-muted-foreground">–</span>
                <Input
                  type="time"
                  value={cClose}
                  onChange={(e) => setCClose(e.target.value)}
                  className="w-28"
                  dir="ltr"
                />
              </div>
            ) : null}
            <div className="space-y-1">
              <Label className="text-xs">{t("reason")}</Label>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t("reasonPlaceholder")}
              />
            </div>
            <Button onClick={onAddClosure} disabled={adding}>
              <Plus /> {t("addClosure")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
