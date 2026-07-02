"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Venus, Mars } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveGenderSchedule } from "./actions";
import type { GenderWindow } from "@/lib/clinic-hours";

/** Localised weekday name (Jan 7 2024 is a Sunday = weekday 0). */
function dayName(weekday: number, locale: string): string {
  const d = new Date(Date.UTC(2024, 0, 7 + weekday));
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    timeZone: "UTC",
  }).format(d);
}

type Col = { open: boolean; start: string; end: string };
type DayRow = { weekday: number; women: Col; men: Col };

function buildRows(windows: GenderWindow[]): DayRow[] {
  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const w = windows.find((x) => x.weekday === weekday && x.gender === "female");
    const m = windows.find((x) => x.weekday === weekday && x.gender === "male");
    return {
      weekday,
      women: w
        ? { open: true, start: w.start_time, end: w.end_time }
        : { open: false, start: "09:00", end: "13:00" },
      men: m
        ? { open: true, start: m.start_time, end: m.end_time }
        : { open: false, start: "14:00", end: "18:00" },
    };
  });
}

export function GenderHoursEditor({ windows }: { windows: GenderWindow[] }) {
  const t = useTranslations("genderHours");
  const locale = useLocale();
  const router = useRouter();
  const [rows, setRows] = useState<DayRow[]>(() => buildRows(windows));
  const [saving, startSave] = useTransition();

  function patch(weekday: number, gender: "women" | "men", p: Partial<Col>) {
    setRows((rs) =>
      rs.map((r) =>
        r.weekday === weekday ? { ...r, [gender]: { ...r[gender], ...p } } : r,
      ),
    );
  }

  function onSave() {
    // Client-side sanity: an enabled column needs end after start.
    for (const r of rows) {
      for (const col of [r.women, r.men]) {
        if (col.open && col.start >= col.end) return void toast.error(t("badRange"));
      }
    }
    startSave(async () => {
      const res = await saveGenderSchedule(rows);
      if (res.error) return void toast.error(res.error);
      toast.success(t("saved"));
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("weeklyTitle")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("weeklyHelp")}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Column headers */}
        <div className="hidden grid-cols-[7rem_1fr_1fr] gap-3 sm:grid">
          <span />
          <span className="flex items-center gap-1.5 text-sm font-medium text-pink-600 dark:text-pink-400">
            <Venus className="h-4 w-4" /> {t("women")}
          </span>
          <span className="flex items-center gap-1.5 text-sm font-medium text-sky-600 dark:text-sky-400">
            <Mars className="h-4 w-4" /> {t("men")}
          </span>
        </div>

        {rows.map((r) => (
          <div
            key={r.weekday}
            className="grid grid-cols-1 items-start gap-3 border-b pb-3 last:border-0 last:pb-0 sm:grid-cols-[7rem_1fr_1fr] sm:items-center"
          >
            <span className="text-sm font-medium">{dayName(r.weekday, locale)}</span>
            <GenderCell
              icon="women"
              col={r.women}
              onToggle={(v) => patch(r.weekday, "women", { open: v })}
              onStart={(v) => patch(r.weekday, "women", { start: v })}
              onEnd={(v) => patch(r.weekday, "women", { end: v })}
              closedLabel={t("closedDay")}
            />
            <GenderCell
              icon="men"
              col={r.men}
              onToggle={(v) => patch(r.weekday, "men", { open: v })}
              onStart={(v) => patch(r.weekday, "men", { start: v })}
              onEnd={(v) => patch(r.weekday, "men", { end: v })}
              closedLabel={t("closedDay")}
            />
          </div>
        ))}

        <Button onClick={onSave} disabled={saving}>
          {t("save")}
        </Button>
      </CardContent>
    </Card>
  );
}

function GenderCell({
  icon,
  col,
  onToggle,
  onStart,
  onEnd,
  closedLabel,
}: {
  icon: "women" | "men";
  col: Col;
  onToggle: (v: boolean) => void;
  onStart: (v: string) => void;
  onEnd: (v: string) => void;
  closedLabel: string;
}) {
  return (
    <div className="flex items-center gap-2">
      {/* Small gender marker on mobile (headers are hidden there) */}
      <span className="sm:hidden">
        {icon === "women" ? (
          <Venus className="h-4 w-4 text-pink-600 dark:text-pink-400" />
        ) : (
          <Mars className="h-4 w-4 text-sky-600 dark:text-sky-400" />
        )}
      </span>
      <Switch checked={col.open} onCheckedChange={onToggle} />
      {col.open ? (
        <div className="flex items-center gap-1.5" dir="ltr">
          <Input
            type="time"
            value={col.start}
            onChange={(e) => onStart(e.target.value)}
            className="w-[6.5rem]"
            dir="ltr"
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="time"
            value={col.end}
            onChange={(e) => onEnd(e.target.value)}
            className="w-[6.5rem]"
            dir="ltr"
          />
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">{closedLabel}</span>
      )}
    </div>
  );
}
