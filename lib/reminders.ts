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

/**
 * Approved Content template SIDs (mirror of docs/template-sids.md). Used as a
 * fallback when the WHATSAPP_<TYPE>_CONTENT_SID_<LANG> env var doesn't resolve in
 * the running app — which it currently doesn't, so reminders silently fell back
 * to free-form and were dropped outside the 24h window. Hardcoding the proven
 * SIDs guarantees out-of-window template delivery. If a template is re-approved
 * with a new SID, update BOTH here and the env var.
 */
const TEMPLATE_SID_FALLBACK: Partial<
  Record<"REMINDER" | "POSTCARE" | "WELLBEING" | "PREP", Record<Locale, string>>
> = {
  REMINDER: {
    en: "HX58725567f514a5a575d4f46f608aa154",
    he: "HXfbc431137389e695bc61c037beb6edce",
    ar: "HXcbb9a15edf7167d6b600ca082b9d2ad8",
  },
  // Sent as a follow-up to the reminder (the reminder template can't carry prep).
  PREP: {
    en: "HX628c5f9af6812cc2446644fbbe286c73",
    he: "HX51e0ac9df4b885db5aad8dc3ec00fdf5",
    ar: "HXe3c45a44aaf863e80832f492cdc33d5a",
  },
  POSTCARE: {
    en: "HXc343889de83ba9e14d343dbecad6848c",
    he: "HX91a4a0c49d7fba8d7cd2b8d39f870fde",
    ar: "HX9e465bb8ee721afb7a3f5e8f1b7f9542",
  },
  WELLBEING: {
    en: "HX64ba406b2819c09746e4cede645e122f",
    he: "HX7108557bb5bfb9f396c4e81d71192e53",
    ar: "HX281c3b276bd5bab8acd1195982b3a8dc",
  },
};

/**
 * The Content SID for a proactive template, preferring the env var but falling
 * back to the documented SID so delivery never silently degrades to free-form.
 */
export function proactiveTemplateSid(
  type: "REMINDER" | "POSTCARE" | "WELLBEING" | "PREP",
  lang: Locale,
): string | undefined {
  const fromEnv = process.env[`WHATSAPP_${type}_CONTENT_SID_${lang.toUpperCase()}`];
  return fromEnv || TEMPLATE_SID_FALLBACK[type]?.[lang];
}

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

/**
 * The `{{2}}` value for the approved REMINDER template, whose fixed text already
 * supplies the preposition ("on {{2}}" / "يوم {{2}}" / "ב{{2}}"). So this must be
 * a BARE date — a weekday + numeric day/month + time — with NO preposition and NO
 * relative phrase ("in two days"/"tomorrow"), otherwise it reads "on in two days".
 */
export function templateWhen(lang: Locale, iso: string): string {
  const d = new Date(iso);
  const weekday = new Intl.DateTimeFormat(LOCALE_TAG[lang], {
    timeZone: "Asia/Jerusalem",
    weekday: "long",
  }).format(d);
  const dm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
  }).format(d); // numeric D/M, e.g. "2/7"
  const time = timeLabel(lang, iso);

  // For near-term appointments (today / tomorrow / in two days) also tack on a
  // relative nudge after the date, by whole calendar days in Israel time.
  const dayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const dayDiff = Math.round(
    (Date.parse(dayFmt.format(d)) - Date.parse(dayFmt.format(new Date()))) /
      86_400_000,
  );
  const REL: Record<Locale, Record<number, string>> = {
    ar: { 0: "اليوم", 1: "كمان يوم", 2: "كمان يومين" },
    he: { 0: "היום", 1: "עוד יום", 2: "עוד יומיים" },
    en: { 0: "today", 1: "in 1 day", 2: "in 2 days" },
  };
  const rel = REL[lang][dayDiff] ? ` — ${REL[lang][dayDiff]}` : "";

  if (lang === "he") return `${weekday} (${dm}) בשעה ${time}${rel}`;
  if (lang === "ar") return `${weekday} (${dm}) الساعة ${time}${rel}`;
  return `${weekday} (${dm}) at ${time}${rel}`;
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
