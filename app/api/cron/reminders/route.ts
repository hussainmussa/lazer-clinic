import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppMessage, sendWhatsAppTemplate } from "@/lib/whatsapp";
import {
  relativeWhen,
  reminderText,
  preCareText,
  prepMessage,
  proactiveTemplateSid,
  templateWhen,
} from "@/lib/reminders";
import { logNotification } from "@/lib/notifications";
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

/** Wellbeing check-up sent ~2 days after the treatment. Invites a reply so the
 *  bot (and staff, via escalation) can follow up on any issue. */
function wellbeingText(lang: Locale, treatment: string): string {
  if (lang === "he") {
    return `💜 היי! עברו כמה ימים מאז הטיפול שלך (${treatment}) ב-Silky Touch. איך את/ה מרגיש/ה — יש אדמומיות, גירוי או משהו שמטריד? כתבו לנו כאן ונשמח לעזור או לחבר אתכם לצוות 🙏`;
  }
  if (lang === "ar") {
    return `💜 مرحبًا! مرّ يومان على جلستك (${treatment}) في Silky Touch. كيف حالك — في أي احمرار أو تهيّج أو شي مقلق؟ اكتب/ي لنا هون ومنساعدك، أو منوصلك بالفريق 🙏`;
  }
  return `💜 Hi! It's been a couple of days since your ${treatment} at Silky Touch. How are you feeling — any redness, irritation or concerns? Just reply here and we'll help, or connect you with our team 🙏`;
}

type ApptRow = {
  id: string;
  client_id: string;
  scheduled_at: string;
  duration_min: number;
  reminder_48h_at: string | null;
  reminder_24h_at: string | null;
  reminder_2h_at: string | null;
  postcare_at: string | null;
  wellbeing_at: string | null;
  clients: { phone: string; preferred_language: Locale | null } | null;
  treatments: {
    name_en: string;
    name_he: string;
    name_ar: string;
    prep_instructions: string | null;
    prep_instructions_he: string | null;
    prep_instructions_ar: string | null;
  } | null;
};

function treatmentName(a: ApptRow, lang: Locale): string {
  return a.treatments
    ? (a.treatments[`name_${lang}`] ?? a.treatments.name_en)
    : "appointment";
}

/**
 * Prep instructions in the CLIENT's language. The base `prep_instructions` is
 * English; HE/AR live in their own columns (the treatments form auto-translates
 * on save). Fall back to the base text only if the localized one is missing —
 * better than dropping safety prep, though it means an English line in a non-EN
 * reminder until that treatment's translation is filled in.
 */
function prepInstructions(a: ApptRow, lang: Locale): string | null {
  const t = a.treatments;
  if (!t) return null;
  if (lang === "he") return t.prep_instructions_he ?? t.prep_instructions;
  if (lang === "ar") return t.prep_instructions_ar ?? t.prep_instructions;
  return t.prep_instructions;
}

/**
 * Send a proactive (business-initiated) message. Reminders / post-care /
 * wellbeing almost always land OUTSIDE WhatsApp's 24-hour service window, where
 * WhatsApp permits only APPROVED TEMPLATES — free-form text is rejected with
 * error 63016.
 *
 * WhatsApp rejects templates whose body is only a variable, and a template's
 * fixed text is language-specific, so each (type × language) is its own approved
 * template with its own Content SID — read from WHATSAPP_<TYPE>_CONTENT_SID_<LANG>
 * (e.g. WHATSAPP_REMINDER_CONTENT_SID_AR). Variables: REMINDER → {{1}} treatment,
 * {{2}} when; POSTCARE/WELLBEING → {{1}} treatment. See docs/whatsapp-templates.md.
 *
 * When no SID is configured for that type+language we fall back to the localized
 * free-form text (delivers only inside the 24h window) so the flow stays testable
 * before the templates are approved.
 */
async function sendProactive(
  type: "REMINDER" | "POSTCARE" | "WELLBEING",
  lang: Locale,
  phone: string,
  variables: Record<string, string>,
  fallbackText: string,
): Promise<{ ok: boolean; error?: string }> {
  const sid = proactiveTemplateSid(type, lang);
  return sid
    ? sendWhatsAppTemplate(phone, sid, variables)
    : sendWhatsAppMessage(phone, fallbackText);
}

/**
 * Prep follow-up. The approved REMINDER template can't carry prep (WhatsApp
 * rejects optional variables), so when a reminder goes out as a template we send
 * the prep as its OWN message: via the approved PREP template if configured
 * (reaches out-of-window too), otherwise free-form (in-window only).
 */
async function sendPrep(
  lang: Locale,
  phone: string,
  treatment: string,
  prep: string,
): Promise<void> {
  const sid = proactiveTemplateSid("PREP", lang);
  if (sid) {
    await sendWhatsAppTemplate(phone, sid, { 1: treatment, 2: prep });
  } else {
    await sendWhatsAppMessage(phone, prepMessage(lang, treatment, prep));
  }
}

/** True when the REMINDER template is active for this language (so the reminder
 *  omits prep and we must send it as a follow-up). */
function reminderUsesTemplate(lang: Locale): boolean {
  return Boolean(proactiveTemplateSid("REMINDER", lang));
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
    "id, client_id, scheduled_at, duration_min, reminder_48h_at, reminder_24h_at, reminder_2h_at, postcare_at, wellbeing_at, clients(phone, preferred_language), treatments(name_en, name_he, name_ar, prep_instructions, prep_instructions_he, prep_instructions_ar)";
  const sent: { id: string; type: string; ok: boolean; error?: string }[] = [];

  // --- Upcoming: 24h + 2h reminders (catch-up; column guard prevents repeats) ---
  const { data: upcoming, error: upcomingErr } = await supabase
    .from("appointments")
    .select(select)
    .in("status", ["booked", "confirmed"])
    .gte("scheduled_at", new Date(now).toISOString())
    .lte("scheduled_at", new Date(now + 49 * 60 * 60_000).toISOString())
    .order("scheduled_at", { ascending: true })
    .returns<ApptRow[]>();
  // Surface query failures loudly — a missing column used to make this return
  // null silently, so reminders quietly never sent and nothing flagged it.
  if (upcomingErr) {
    console.error("[cron/reminders] upcoming query failed:", upcomingErr.message);
  }

  for (const a of upcoming ?? []) {
    const phone = a.clients?.phone;
    if (!phone) continue;
    const lang = a.clients?.preferred_language ?? "en";
    const minsUntil = (new Date(a.scheduled_at).getTime() - now) / 60_000;
    const treatment = treatmentName(a, lang);

    // 48h reminder window: from two days out down to 24h before.
    if (minsUntil <= 48 * 60 && minsUntil > 24 * 60 && !a.reminder_48h_at) {
      const when = relativeWhen(lang, "48h", a.scheduled_at);
      let msg = reminderText(lang, treatment, when);
      const prep = prepInstructions(a, lang);
      if (prep) msg += preCareText(lang, prep);
      const res = await sendProactive(
        "REMINDER",
        lang,
        phone,
        { 1: treatment, 2: templateWhen(lang, a.scheduled_at) },
        msg,
      );
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ reminder_48h_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      await logNotification(supabase, {
        appointment_id: a.id,
        client_id: a.client_id,
        type: "reminder_48h",
        status: res.ok ? "sent" : "failed",
        error: res.error,
        content: msg,
      });
      if (res.ok && prep && reminderUsesTemplate(lang)) {
        await sendPrep(lang, phone, treatment, prep);
      }
      sent.push({ id: a.id, type: "48h", ok: res.ok, error: res.error });
      continue;
    }

    // 24h reminder window: from a day out down to 2h before.
    if (minsUntil <= 24 * 60 && minsUntil > 2 * 60 && !a.reminder_24h_at) {
      const when = relativeWhen(lang, "24h", a.scheduled_at);
      let msg = reminderText(lang, treatment, when);
      const prep = prepInstructions(a, lang);
      if (prep) msg += preCareText(lang, prep);
      const res = await sendProactive(
        "REMINDER",
        lang,
        phone,
        { 1: treatment, 2: templateWhen(lang, a.scheduled_at) },
        msg,
      );
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ reminder_24h_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      await logNotification(supabase, {
        appointment_id: a.id,
        client_id: a.client_id,
        type: "reminder_24h",
        status: res.ok ? "sent" : "failed",
        error: res.error,
        content: msg,
      });
      if (res.ok && prep && reminderUsesTemplate(lang)) {
        await sendPrep(lang, phone, treatment, prep);
      }
      sent.push({ id: a.id, type: "24h", ok: res.ok, error: res.error });
      continue;
    }

    // 2h reminder window: the last couple of hours before the appointment.
    if (minsUntil <= 2 * 60 && minsUntil > 0 && !a.reminder_2h_at) {
      const when = relativeWhen(lang, "2h", a.scheduled_at);
      const msg = reminderText(lang, treatment, when);
      const res = await sendProactive(
        "REMINDER",
        lang,
        phone,
        { 1: treatment, 2: templateWhen(lang, a.scheduled_at) },
        msg,
      );
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ reminder_2h_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      await logNotification(supabase, {
        appointment_id: a.id,
        client_id: a.client_id,
        type: "reminder_2h",
        status: res.ok ? "sent" : "failed",
        error: res.error,
        content: msg,
      });
      sent.push({ id: a.id, type: "2h", ok: res.ok, error: res.error });
    }
  }

  // --- Recently finished: post-care (~30 min after) + wellbeing check (~2 days
  //     after). Look back far enough to catch the 2-day check (+ a buffer). ---
  const { data: past, error: pastErr } = await supabase
    .from("appointments")
    .select(select)
    .in("status", ["booked", "confirmed", "completed"])
    .gte("scheduled_at", new Date(now - 4 * 24 * 60 * 60_000).toISOString())
    .lt("scheduled_at", new Date(now).toISOString())
    .returns<ApptRow[]>();
  if (pastErr) {
    console.error("[cron/reminders] past query failed:", pastErr.message);
  }

  for (const a of past ?? []) {
    const phone = a.clients?.phone;
    if (!phone) continue;
    const lang = a.clients?.preferred_language ?? "en";
    const treatment = treatmentName(a, lang);
    const endMs = new Date(a.scheduled_at).getTime() + a.duration_min * 60_000;

    // Post-care: ~30 min after it ends.
    if (!a.postcare_at && now >= endMs + 30 * 60_000) {
      const msg = aftercareText(lang, treatment);
      const res = await sendProactive(
        "POSTCARE",
        lang,
        phone,
        { 1: treatment },
        msg,
      );
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ postcare_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      await logNotification(supabase, {
        appointment_id: a.id,
        client_id: a.client_id,
        type: "postcare",
        status: res.ok ? "sent" : "failed",
        error: res.error,
        content: msg,
      });
      sent.push({ id: a.id, type: "aftercare", ok: res.ok, error: res.error });
    }

    // Wellbeing check-up: ~2 days after it ends.
    if (!a.wellbeing_at && now >= endMs + 48 * 60 * 60_000) {
      const msg = wellbeingText(lang, treatment);
      const res = await sendProactive(
        "WELLBEING",
        lang,
        phone,
        { 1: treatment },
        msg,
      );
      if (res.ok) {
        await supabase
          .from("appointments")
          .update({ wellbeing_at: new Date(now).toISOString() })
          .eq("id", a.id);
      }
      await logNotification(supabase, {
        appointment_id: a.id,
        client_id: a.client_id,
        type: "wellbeing",
        status: res.ok ? "sent" : "failed",
        error: res.error,
        content: msg,
      });
      sent.push({ id: a.id, type: "wellbeing", ok: res.ok, error: res.error });
    }
  }

  // --- Auto-return to bot: a handoff idle for >1h flips back to the bot, so a
  //     staff member who forgot to hand back — OR a handoff_pending that was never
  //     picked up — doesn't leave the conversation trapped (the webhook stays
  //     silent on those statuses, so later messages would be silently dropped). ---
  const { data: stale } = await supabase
    .from("conversations")
    .select("id")
    .in("status", ["human_active", "handoff_pending"])
    .lt("updated_at", new Date(now - 60 * 60_000).toISOString())
    .returns<{ id: string }[]>();
  for (const c of stale ?? []) {
    const { error } = await supabase
      .from("conversations")
      .update({
        status: "bot_active",
        handoff_taken_by: null,
        updated_at: new Date(now).toISOString(),
      })
      .eq("id", c.id);
    // Clear any unanswered handoff for this conversation from the queue.
    await supabase
      .from("handoffs")
      .update({ status: "expired" })
      .eq("conversation_id", c.id)
      .eq("status", "pending");
    sent.push({ id: c.id, type: "auto-return-to-bot", ok: !error, error: error?.message });
  }

  const errors = [
    upcomingErr && `upcoming: ${upcomingErr.message}`,
    pastErr && `past: ${pastErr.message}`,
  ].filter(Boolean);

  return NextResponse.json({
    checked: (upcoming?.length ?? 0) + (past?.length ?? 0),
    sent,
    ...(errors.length ? { errors } : {}),
  });
}

export async function GET(req: NextRequest) {
  return handle(req);
}
export async function POST(req: NextRequest) {
  return handle(req);
}
