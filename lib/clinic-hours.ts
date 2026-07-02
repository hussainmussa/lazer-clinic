import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Clinic schedule: a weekly hours template + closures (days off / holidays /
 * vacations / custom hours). Reads via the service-role client; falls back to a
 * sensible default week if the tables don't exist yet (pre-migration), so the
 * bot keeps working. Times are "HH:MM", dates "YYYY-MM-DD", weekday 0 = Sunday.
 */

export interface DayHours {
  weekday: number;
  is_open: boolean;
  open_time: string;
  close_time: string;
}
export interface Closure {
  id: string;
  start_date: string;
  end_date: string;
  /** null = fully closed; set = custom hours for the range. */
  open_time: string | null;
  close_time: string | null;
  reason: string | null;
}
export type Gender = "male" | "female";

/** A slice of a weekday reserved for one gender ("HH:MM"; weekday 0 = Sunday). */
export interface GenderWindow {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  gender: Gender;
}
export interface Schedule {
  hours: DayHours[];
  closures: Closure[];
  genderWindows: GenderWindow[];
}
export interface EffectiveHours {
  open: boolean;
  openTime: string;
  closeTime: string;
  /** Closure reason when a closure governs the date (off or custom hours). */
  reason: string | null;
}

type DB = SupabaseClient<Database>;

export const DEFAULT_HOURS: DayHours[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  is_open: weekday <= 4, // Sun–Thu open, Fri–Sat closed
  open_time: "09:00",
  close_time: "18:00",
}));

/**
 * Converts an Israel-local wall-clock string ("YYYY-MM-DDTHH:MM", as the bot
 * emits) into the correct UTC Date — accounting for Israel DST (UTC+2/+3).
 * Without this, `new Date("...T14:00")` is parsed in the server's zone (UTC on
 * Vercel), shifting every booking 2–3 hours.
 */
export function israelLocalToUtc(local: string): Date {
  const clean = local.trim().replace(/(Z|[+-]\d{2}:?\d{2})$/, "");
  const asIfUtc = new Date(`${clean}Z`);
  if (Number.isNaN(asIfUtc.getTime())) return new Date(NaN);
  const tz = new Date(asIfUtc.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
  const utc = new Date(asIfUtc.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(asIfUtc.getTime() - (tz.getTime() - utc.getTime()));
}

/** Israel-local "YYYY-MM-DD" for a Date. */
export function israelDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

const WD: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Weekday (0 = Sun) of a "YYYY-MM-DD" date, in Israel time. */
export function weekdayOf(date: string): number {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jerusalem",
    weekday: "short",
  }).format(new Date(`${date}T12:00:00Z`));
  return WD[name] ?? 0;
}

export async function fetchSchedule(supabase: DB): Promise<Schedule> {
  try {
    const today = israelDate(new Date());
    const [h, c, g] = await Promise.all([
      supabase
        .from("clinic_hours")
        .select("weekday, is_open, open_time, close_time")
        .order("weekday"),
      supabase
        .from("clinic_closures")
        .select("id, start_date, end_date, open_time, close_time, reason")
        .gte("end_date", today)
        .order("start_date"),
      supabase
        .from("clinic_gender_windows")
        .select("id, weekday, start_time, end_time, gender")
        .order("weekday")
        .order("start_time"),
    ]);
    const hours =
      h.data && h.data.length === 7 ? (h.data as DayHours[]) : DEFAULT_HOURS;
    return {
      hours,
      closures: (c.data as Closure[]) ?? [],
      genderWindows: (g.data as GenderWindow[]) ?? [],
    };
  } catch {
    return { hours: DEFAULT_HOURS, closures: [], genderWindows: [] };
  }
}

/** "HH:MM" → minutes since midnight. */
export function hhmmToMin(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}

/** minutes since midnight → "HH:MM". */
export function minToHhmm(m: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export interface DayPlan {
  open: boolean;
  /** Closure reason when a closure governs the date. */
  reason: string | null;
  /** true = everyone/mixed (legacy weekly hours or a custom-hours closure). */
  mixed: boolean;
  /** Per-gender bookable windows (only when the clinic runs segregated hours). */
  windows: { gender: Gender; startMin: number; endMin: number }[];
  /** Envelope of the day for display (earliest open … latest close). */
  openMin: number;
  closeMin: number;
}

/**
 * The single source of truth for a date: whether it's open, and either the
 * mixed open window or the per-gender windows. A clinic is in "segregated mode"
 * as soon as ANY gender window exists — then days with no window for a gender
 * are closed to that gender, and days with no windows at all are fully closed.
 * With no gender windows anywhere, it falls back to the legacy weekly hours.
 */
export function dayPlan(date: string, schedule: Schedule): DayPlan {
  const closure = schedule.closures.find(
    (c) => date >= c.start_date && date <= c.end_date,
  );
  if (closure) {
    if (!closure.open_time || !closure.close_time) {
      return { open: false, reason: closure.reason, mixed: false, windows: [], openMin: 0, closeMin: 0 };
    }
    return {
      open: true,
      reason: closure.reason,
      mixed: true,
      windows: [],
      openMin: hhmmToMin(closure.open_time),
      closeMin: hhmmToMin(closure.close_time),
    };
  }

  const wd = weekdayOf(date);
  const segregated = schedule.genderWindows.length > 0;

  if (segregated) {
    const windows = schedule.genderWindows
      .filter((w) => w.weekday === wd)
      .map((w) => ({
        gender: w.gender,
        startMin: hhmmToMin(w.start_time),
        endMin: hhmmToMin(w.end_time),
      }));
    if (windows.length === 0) {
      return { open: false, reason: null, mixed: false, windows: [], openMin: 0, closeMin: 0 };
    }
    return {
      open: true,
      reason: null,
      mixed: false,
      windows,
      openMin: Math.min(...windows.map((w) => w.startMin)),
      closeMin: Math.max(...windows.map((w) => w.endMin)),
    };
  }

  const h = schedule.hours.find((x) => x.weekday === wd) ?? DEFAULT_HOURS[wd];
  return {
    open: h.is_open,
    reason: null,
    mixed: true,
    windows: [],
    openMin: hhmmToMin(h.open_time),
    closeMin: hhmmToMin(h.close_time),
  };
}

/** Effective open hours for a given "YYYY-MM-DD" date. */
export function effectiveHours(date: string, schedule: Schedule): EffectiveHours {
  const closure = schedule.closures.find(
    (c) => date >= c.start_date && date <= c.end_date,
  );
  if (closure) {
    if (!closure.open_time || !closure.close_time) {
      return { open: false, openTime: "", closeTime: "", reason: closure.reason };
    }
    return {
      open: true,
      openTime: closure.open_time,
      closeTime: closure.close_time,
      reason: closure.reason,
    };
  }
  const wd = weekdayOf(date);
  const h = schedule.hours.find((x) => x.weekday === wd) ?? DEFAULT_HOURS[wd];
  return { open: h.is_open, openTime: h.open_time, closeTime: h.close_time, reason: null };
}

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** One-line schedule summary (weekly hours + upcoming closures) for the prompt. */
export function scheduleSummary(schedule: Schedule): string {
  const weekly = [...schedule.hours]
    .sort((a, b) => a.weekday - b.weekday)
    .map(
      (h) =>
        `${DAY_NAMES[h.weekday]}: ${h.is_open ? `${h.open_time}-${h.close_time}` : "closed"}`,
    )
    .join("; ");
  const closures = schedule.closures.length
    ? schedule.closures
        .map((c) => {
          const range =
            c.start_date === c.end_date
              ? c.start_date
              : `${c.start_date} to ${c.end_date}`;
          const what =
            c.open_time && c.close_time ? `${c.open_time}-${c.close_time}` : "CLOSED";
          return `${range} ${what}${c.reason ? ` (${c.reason})` : ""}`;
        })
        .join("; ")
    : "none";
  if (schedule.genderWindows.length) {
    // Segregated mode: describe each day as WOMEN / MEN windows (this is the
    // real schedule; the mixed weekly line above is ignored in this mode).
    const byDay = [0, 1, 2, 3, 4, 5, 6].map((wd) => {
      const ws = schedule.genderWindows
        .filter((w) => w.weekday === wd)
        .sort((a, b) => a.start_time.localeCompare(b.start_time));
      if (!ws.length) return `${DAY_NAMES[wd]}: closed`;
      const parts = ws.map(
        (w) =>
          `${w.gender === "female" ? "WOMEN" : "MEN"} ${w.start_time}-${w.end_time}`,
      );
      return `${DAY_NAMES[wd]}: ${parts.join(", ")}`;
    });
    return `Women/Men hours (customers may ONLY book their own gender's window) — ${byDay.join("; ")}. Upcoming days off / special hours — ${closures}.`;
  }
  return `Weekly hours — ${weekly}. Upcoming days off / special hours — ${closures}.`;
}
