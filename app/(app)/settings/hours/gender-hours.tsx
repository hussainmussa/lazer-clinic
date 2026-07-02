"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Plus, Trash2, Venus, Mars } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { addGenderWindow, deleteGenderWindow } from "./actions";
import type { GenderWindow } from "@/lib/clinic-hours";

/** Localised weekday name (Jan 7 2024 is a Sunday = weekday 0). */
function dayName(weekday: number, locale: string): string {
  const d = new Date(Date.UTC(2024, 0, 7 + weekday));
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    timeZone: "UTC",
  }).format(d);
}

export function GenderHoursEditor({ windows }: { windows: GenderWindow[] }) {
  const t = useTranslations("genderHours");
  const locale = useLocale();
  const router = useRouter();

  const [weekday, setWeekday] = useState(0);
  const [gender, setGender] = useState<"female" | "male">("female");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const [adding, startAdd] = useTransition();
  const [deleting, startDelete] = useTransition();

  const sorted = [...windows].sort(
    (a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time),
  );

  function onAdd() {
    if (start >= end) return void toast.error(t("badRange"));
    startAdd(async () => {
      const res = await addGenderWindow({
        weekday,
        start_time: start,
        end_time: end,
        gender,
      });
      if (res.error) return void toast.error(res.error);
      toast.success(t("added"));
      router.refresh();
    });
  }

  function onDelete(id: string) {
    startDelete(async () => {
      const res = await deleteGenderWindow(id);
      if (res.error) return void toast.error(res.error);
      toast.success(t("removed"));
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Existing windows */}
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("none")}</p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((w) => {
              const women = w.gender === "female";
              return (
                <li
                  key={w.id}
                  className="flex items-center justify-between rounded-lg border bg-card px-3 py-2"
                >
                  <div className="flex items-center gap-3">
                    <Badge
                      className={cn(
                        "gap-1",
                        women
                          ? "bg-pink-100 text-pink-800 hover:bg-pink-100 dark:bg-pink-500/20 dark:text-pink-300"
                          : "bg-sky-100 text-sky-800 hover:bg-sky-100 dark:bg-sky-500/20 dark:text-sky-300",
                      )}
                    >
                      {women ? (
                        <Venus className="h-3.5 w-3.5" />
                      ) : (
                        <Mars className="h-3.5 w-3.5" />
                      )}
                      {women ? t("womenOnly") : t("menOnly")}
                    </Badge>
                    <span className="text-sm font-medium">
                      {dayName(w.weekday, locale)}
                    </span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {w.start_time}–{w.end_time}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deleting}
                    onClick={() => onDelete(w.id)}
                    aria-label={t("removed")}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {/* Add form */}
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-5">
          <div className="space-y-1">
            <Label>{t("day")}</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>
                  {dayName(d, locale)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>{t("forGender")}</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={gender}
              onChange={(e) => setGender(e.target.value as "female" | "male")}
            >
              <option value="female">{t("women")}</option>
              <option value="male">{t("men")}</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>{t("start")}</Label>
            <Input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>{t("end")}</Label>
            <Input
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
          <Button onClick={onAdd} disabled={adding}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t("add")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
