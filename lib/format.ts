import type { Locale } from "@/types/database";

const INTL_LOCALE: Record<Locale, string> = {
  en: "en-US",
  he: "he-IL",
  ar: "ar",
};

export function intlLocale(locale: Locale): string {
  return INTL_LOCALE[locale] ?? "en-US";
}

// The clinic operates in Israel — always render dates/times in Israel time so
// every surface agrees regardless of where it's rendered (the server is UTC).
const CLINIC_TZ = "Asia/Jerusalem";

export function formatDate(value: string | Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium",
    timeZone: CLINIC_TZ,
  }).format(new Date(value));
}

export function formatTime(value: string | Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeStyle: "short",
    timeZone: CLINIC_TZ,
  }).format(new Date(value));
}

export function formatDateTime(value: string | Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: CLINIC_TZ,
  }).format(new Date(value));
}

/**
 * Compact elapsed time since `value` — e.g. "3m", "2h", "5d". Used for the
 * "time waiting" badge on handoffs. Numbers are localized so Arabic renders
 * Eastern Arabic numerals.
 */
export function formatElapsed(value: string | Date, locale: Locale): string {
  const ms = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const nf = new Intl.NumberFormat(intlLocale(locale));

  if (minutes < 1) return "<1m";
  if (minutes < 60) return `${nf.format(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${nf.format(hours)}h`;
  const days = Math.floor(hours / 24);
  return `${nf.format(days)}d`;
}

export function formatPrice(value: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: 0,
  }).format(value);
}

/** Initials for an avatar fallback, e.g. "Dana Levi" -> "DL". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
