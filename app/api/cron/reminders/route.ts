import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import type { Locale } from "@/types/database";

// Node runtime (service-role client) + always dynamic (no caching).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Appointment reminders + post-care. A scheduler (Vercel Cron — see vercel.json)
 * hits this every ~15 minutes. De-duplication is DB-backed (reminder_24h_at /
 * reminder_2h_at / postcare_at on each appointment), so a message is sent at
 * most once and a skipped run is caught up on the next run — reliable on
 * serverless, where any in-memory guard would reset every invocation.
 *
 * Protect with CRON_SECRET (Bearer header — Vercel Cron sends it automatically
 * when CRON_SECRET is set — or ?secret=). 401 if unset/mismatch.
 */
const LOCALE_TAG: Record<Locale, string> = {
  en: "en-GB",
  he: "he-IL",
  ar: "ar",
};

function whenLabel(lang: Locale, iso: string): string {
  return new Intl.DateTimeFormat(LOCALE_TAG[lang], {
    timeZone: "Asia/Jerusalem",
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function reminderText(lang: Locale, treatment: string, when: string): string {
  if (lang === "he") {
    return `💜 תזכורת מ-Silky Touch: יש לך תור ל${treatment} ב${when}. כדי לבטל כתבו "ביטול", או "שינוי" כדי לשנות מועד. נתראה!`;
  }
  if (lang === "ar") {
    return `💜 تذكير من Silky Touch: عندك موعد ${treatment} يوم ${when}. إذا بدك تلغي اكتب "إلغاء"، أو "تغيير" لتغيير الموعد. منتظرينك!`;
  }
  return `💜 Reminder from Silky Touch: you have a ${treatment} appointment on ${when}. Reply "cancel" to cancel or "reschedule" to change it. See you soon!`;
}

/** Pre-care line appended to the 24h reminder when the treatment has prep steps. */
function preCareText(lang: Locale, prep: string): string {
  if (lang === "he") return `\n\nלהכנה לפני התור: ${prep}`;
  if (lang === "ar") return `\n\nللتحضير قبل الموعد: ${prep}`;
  return `\n\nTo prepare for your visit: ${prep}`;
}

/** Post-care message sent a little after the appointment ends. */
function aftercareText(lang: Locale, treatment: string): string {
  if (lang === "he") {
    return `💜 תודה שביקרת ב-Silky Touch! לטיפול ${treatment}: מרחו SPF 50+ על האזור ~4 שבועות, הימנעו מסאונה, מקלחות חמות ופעילות מאומצת 24–48 שעות. אדמומיות קלה היא נורמלית. נשמח לעזור בכל שאלה 🙏`;
  }
  if (lang === "ar") {
    return `💜 شكرًا لزيارتك Silky Touch! بعد ${treatment}: ضع/ي واقي شمس SPF 50+ على المنطقة لمدة ~4 أسابيع، وتجنّب/ي الساونا والاستحمام الساخن والمجهود الشديد لمدة 24–48 ساعة. الاحمرار الخفيف طبيعي. نحن هنا لأي سؤال 🙏`;
  }
  return `💜 Thanks for visiting Silky Touch! After your ${treatment}: use SPF 50+ on the area for ~4 weeks and avoid sauna, hot showers and intense exercise for 24–48h. Mild redness is normal. We're here for any questions 🙏`;
}

type ApptRow = {
  id: string;
  scheduled_at: string;
  duration_min: number;
  reminder_24h_at: string | null;
  reminder_2h_at: string | null;
  postcare_at: string | null;
  clients: { phone: string; preferred_language: Locale | null } | null;
  treatments: {
    name_en: string;
    name_he: string;
    name_ar: string;
    prep_instructions: string | null;
  } | null;
};

function treatmentName(a: ApptRow, lang: Locale): string {
  return a.treatments
    ? (a.treatments[`name_${lang}`] ?? a.treatments.name_en)
    : "appointment";
}

async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const provided =
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    req.nextUrl.searchParams.get("secret") ??
    "";
  if (!secret || provided !== secret) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const supabase = createAdminClient();
  const now = Date.now();
  const select =
    "id, scheduled_at, duration_min, reminder_24h_at, reminder_2h_at, postcare_at, clients(phone, preferred_language), treatments(name_en, name_he, name_ar, prep_instructions)";
  const sent: { id: string; type: string; ok: boolean; error?: string }[] = [];

  // --- Upcoming: 24h + 2h reminders (catch-up; column guard prevents repeats) ---
  const { data: upcoming } = await supabase
    .from("appointments")
    .select(select)
    .in("status", ["booked", "confirmed"])
    .gte("scheduled_at", new Date(now).toISOString())
    .lte("scheduled_at", new Date(now + 25 * 60 * 60_000).toISOString())
    .order("scheduled_at", { ascending: true })
    .returns<ApptRow[]>();

  for (const a of upcoming ?? []) {
    const phone = a.clients?.phone;
    if (!phone) continue;
    const lang = a.clients?.preferred_language ?? "en";
    const minsUntil = (new Date(a.scheduled_at).getTime() - now) / 60_000;
    const treatment = treatmentName(a, lang);
    const when = whenLabel(lang, a.scheduled_at);

    // 24h reminder window: from a day out down to 2h before.
    if (minsUntil <= 24 * 60 && minsUntil > 2 * 60 && !a.reminder_24h_at) {
      let msg = reminderText(lang, treatment, when);
      if (a.treatments?.prep_instructions) {
        msg += preCareText(lang, a.treatments.prep_instructions);
      }
      const res = await sendWhatsAppMessage(phone, msg);
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ reminder_24h_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      sent.push({ id: a.id, type: "24h", ok: res.ok, error: res.error });
      continue;
    }

    // 2h reminder window: the last couple of hours before the appointment.
    if (minsUntil <= 2 * 60 && minsUntil > 0 && !a.reminder_2h_at) {
      const res = await sendWhatsAppMessage(
        phone,
        reminderText(lang, treatment, when),
      );
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ reminder_2h_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      sent.push({ id: a.id, type: "2h", ok: res.ok, error: res.error });
    }
  }

  // --- Recently finished: one post-care message (~30 min after it ends) ---
  const { data: past } = await supabase
    .from("appointments")
    .select(select)
    .in("status", ["booked", "confirmed", "completed"])
    .gte("scheduled_at", new Date(now - 24 * 60 * 60_000).toISOString())
    .lt("scheduled_at", new Date(now).toISOString())
    .returns<ApptRow[]>();

  for (const a of past ?? []) {
    if (a.postcare_at) continue;
    const endMs = new Date(a.scheduled_at).getTime() + a.duration_min * 60_000;
    if (now < endMs + 30 * 60_000) continue; // wait ~30 min after it ends
    const phone = a.clients?.phone;
    if (!phone) continue;
    const lang = a.clients?.preferred_language ?? "en";

    const res = await sendWhatsAppMessage(
      phone,
      aftercareText(lang, treatmentName(a, lang)),
    );
    if (res.ok) {
      await supabase
        .from("appointments")
        .update({ postcare_at: new Date(now).toISOString() })
        .eq("id", a.id);
    }
    sent.push({ id: a.id, type: "aftercare", ok: res.ok, error: res.error });
  }

  return NextResponse.json({
    checked: (upcoming?.length ?? 0) + (past?.length ?? 0),
    sent,
  });
}

export async function GET(req: NextRequest) {
  return handle(req);
}
export async function POST(req: NextRequest) {
  return handle(req);
}
