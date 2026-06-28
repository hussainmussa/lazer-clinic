import type { Locale } from "@/types/database";

/**
 * Shared appointment-reminder text, used by both the cron (`/api/cron/reminders`)
 * and the manual "send reminder" button in the appointment dialog, so the wording
 * stays identical in one place.
 */

const LOCALE_TAG: Record<Locale, string> = {
  en: "en-GB",
  he: "he-IL",
  ar: "ar",
};

function timeLabel(lang: Locale, iso: string): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[lang], {
    timeZone: "Asia/Jerusalem",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** Which automated reminder is being sent — drives the relative phrasing. */
export type ReminderKind = "48h" | "24h" | "2h";

/** A friendly relative time for the automated reminders: "in two days at 16:00"
 *  / "tomorrow at 16:00" / "in two hours" (no clock time when imminent). */
export function relativeWhen(lang: Locale, kind: ReminderKind, iso: string): string {
  if (kind === "2h") {
    return lang === "he" ? "בעוד שעתיים" : lang === "ar" ? "بعد ساعتين" : "in two hours";
  }
  const time = timeLabel(lang, iso);
  if (kind === "24h") {
    return lang === "he"
      ? `מחר בשעה ${time}`
      : lang === "ar"
        ? `غدًا الساعة ${time}`
        : `tomorrow at ${time}`;
  }
  return lang === "he"
    ? `בעוד יומיים בשעה ${time}`
    : lang === "ar"
      ? `بعد يومين الساعة ${time}`
      : `in two days at ${time}`;
}

/** Full "on <weekday, day month> at <time>" phrase (with the preposition baked
 *  in) for a manual send where the appointment may be any distance away. */
function fullWhen(lang: Locale, iso: string): string {
  const date = new Intl.DateTimeFormat(LOCALE_TAG[lang], {
    timeZone: "Asia/Jerusalem",
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(iso));
  const time = timeLabel(lang, iso);
  if (lang === "he") return `ביום ${date} בשעה ${time}`;
  if (lang === "ar") return `يوم ${date} الساعة ${time}`;
  return `on ${date} at ${time}`;
}

/** Auto-pick the phrasing for a manual reminder: relative if the appointment is
 *  within two days, otherwise the full date. */
export function whenPhrase(lang: Locale, iso: string): string {
  const mins = (new Date(iso).getTime() - Date.now()) / 60_000;
  if (mins > 0 && mins <= 2 * 60) return relativeWhen(lang, "2h", iso);
  if (mins > 0 && mins <= 24 * 60) return relativeWhen(lang, "24h", iso);
  if (mins > 0 && mins <= 48 * 60) return relativeWhen(lang, "48h", iso);
  return fullWhen(lang, iso);
}

export function reminderText(lang: Locale, treatment: string, when: string): string {
  if (lang === "he") {
    return `💜 תזכורת מ-Silky Touch:\nיש לך תור ל${treatment} ${when}. כדי לבטל כתבו "ביטול", או "שינוי" כדי לשנות מועד. נתראה!`;
  }
  if (lang === "ar") {
    return `💜 تذكير من Silky Touch:\nعندك موعد ${treatment} ${when}. إذا بدك تلغي اكتب "إلغاء"، أو "تغيير" لتغيير الموعد. منتظرينك!`;
  }
  return `💜 Reminder from Silky Touch:\nYou have a ${treatment} appointment ${when}. Reply "cancel" to cancel or "reschedule" to change it. See you soon!`;
}

/** Pre-care block appended to the reminder when the treatment has prep steps. */
export function preCareText(lang: Locale, prep: string): string {
  if (lang === "he") return `\n\nלהכנה לפני התור:\n${prep}`;
  if (lang === "ar") return `\n\nللتحضير قبل الموعد:\n${prep}`;
  return `\n\nTo prepare for your visit:\n${prep}`;
}

/** Standalone "to prepare for your visit" message — sent as its own follow-up
 *  when the reminder went out as an approved template (which can't carry prep).
 *  Matches the prep template body (variables {{1}} = treatment, {{2}} = prep). */
export function prepMessage(lang: Locale, treatment: string, prep: string): string {
  if (lang === "he")
    return `💜 Silky Touch — להכנה לקראת תור ${treatment}:\n${prep}\n\nשאלות? פשוט השב/י כאן 🙏`;
  if (lang === "ar")
    return `💜 Silky Touch — للتحضير لموعد ${treatment}:\n${prep}\n\nأي سؤال؟ راسلنا هنا 🙏`;
  return `💜 Silky Touch — to prepare for your ${treatment} appointment:\n${prep}\n\nAny questions? Just reply here 🙏`;
}

/** Prep instructions in the client's language, falling back to the base text. */
export function localizedPrep(
  lang: Locale,
  prep: { base: string | null; he: string | null; ar: string | null },
): string | null {
  if (lang === "he") return prep.he ?? prep.base;
  if (lang === "ar") return prep.ar ?? prep.base;
  return prep.base;
}
