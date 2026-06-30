import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppMessage, sendWhatsAppTemplate } from "@/lib/whatsapp";
import { logNotification } from "@/lib/notifications";
import type { Locale } from "@/types/database";

// Node runtime (service-role client) + always dynamic (no caching).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Automated check-ups / rebook nudges. A scheduler hits this (e.g. once a day).
 * For every ACTIVE treatment course where the client still has sessions left,
 * isn't already booked, and is due for the next session by the course's spacing,
 * we send a friendly "time for your next session?" nudge — at most once per
 * cooldown window (tracked via treatment_courses.last_nudge_at).
 *
 * WhatsApp's 24h rule: these land weeks after the last message, so they must go
 * out as an APPROVED TEMPLATE. A template's fixed text is language-specific, so
 * each language is its own approved template — WHATSAPP_REBOOK_CONTENT_SID_<LANG>
 * (e.g. WHATSAPP_REBOOK_CONTENT_SID_HE), with {{1}} = treatment name. Without a
 * SID for the client's language we fall back to a free-form send (works only
 * inside the 24h window / the sandbox) so the logic is testable before approval.
 * See docs/whatsapp-templates.md.
 *
 * Protect with CRON_SECRET (Bearer header or ?secret=). 401 if unset/mismatch.
 */
const DEFAULT_INTERVAL_WEEKS = 4;
const NUDGE_COOLDOWN_DAYS = 10;

function nudgeText(lang: Locale, treatment: string, remaining: number): string {
  const left = remaining > 0;
  if (lang === "he") {
    return `💜 Silky Touch: הגיע הזמן לפגישת ${treatment} הבאה שלך${
      left ? ` (נותרו ${remaining} בסדרה)` : ""
    }. רוצה שנמצא לך מועד? פשוט השב/י כאן ונעזור לך לקבוע תור. 🙏`;
  }
  if (lang === "ar") {
    return `💜 Silky Touch: حان وقت جلستك القادمة من ${treatment}${
      left ? ` (متبقّي ${remaining} في برنامجك)` : ""
    }. بدك نلاقي لك موعد؟ ردّ/ي هون ومنساعدك بالحجز. 🙏`;
  }
  return `💜 Silky Touch: you're due for your next ${treatment} session${
    left ? ` (${remaining} left in your plan)` : ""
  }. Want us to find you a time? Just reply here and we'll help you book. 🙏`;
}

type CourseRow = {
  id: string;
  client_id: string;
  total_sessions: number;
  completed_sessions: number;
  interval_weeks: number | null;
  started_at: string | null;
  created_at: string;
  last_nudge_at: string | null;
  clients: { phone: string; preferred_language: Locale | null } | null;
  treatments: { name_en: string; name_he: string; name_ar: string } | null;
};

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

  const { data: courses, error: coursesErr } = await supabase
    .from("treatment_courses")
    .select(
      "id, client_id, total_sessions, completed_sessions, interval_weeks, started_at, created_at, last_nudge_at, clients(phone, preferred_language), treatments(name_en, name_he, name_ar)",
    )
    .eq("status", "active")
    .returns<CourseRow[]>();
  if (coursesErr) {
    console.error("[cron/checkups] courses query failed:", coursesErr.message);
  }

  const open = (courses ?? []).filter(
    (c) => c.completed_sessions < c.total_sessions && c.clients?.phone,
  );

  // Pull every relevant client's appointments once, then group in memory.
  const clientIds = [...new Set(open.map((c) => c.client_id))];
  const apptsByClient = new Map<string, { scheduled_at: string }[]>();
  if (clientIds.length) {
    const { data: appts } = await supabase
      .from("appointments")
      .select("client_id, scheduled_at")
      .in("client_id", clientIds)
      .neq("status", "cancelled");
    for (const a of appts ?? []) {
      const list = apptsByClient.get(a.client_id) ?? [];
      list.push({ scheduled_at: a.scheduled_at });
      apptsByClient.set(a.client_id, list);
    }
  }

  const sent: { course: string; ok: boolean; error?: string }[] = [];

  for (const c of open) {
    const appts = apptsByClient.get(c.client_id) ?? [];
    const hasUpcoming = appts.some(
      (a) => new Date(a.scheduled_at).getTime() >= now,
    );
    if (hasUpcoming) continue; // already booked — no nudge needed

    // Base the "due" clock on the most recent past visit, else course start.
    const pastTimes = appts
      .map((a) => new Date(a.scheduled_at).getTime())
      .filter((t) => t < now);
    const baseMs = pastTimes.length
      ? Math.max(...pastTimes)
      : new Date(c.started_at ?? c.created_at).getTime();

    const intervalWeeks = c.interval_weeks ?? DEFAULT_INTERVAL_WEEKS;
    const dueMs = baseMs + intervalWeeks * 7 * 24 * 60 * 60_000;
    if (now < dueMs) continue; // not due yet

    // Cooldown: don't re-nudge the same course within the window.
    if (
      c.last_nudge_at &&
      now - new Date(c.last_nudge_at).getTime() <
        NUDGE_COOLDOWN_DAYS * 24 * 60 * 60_000
    ) {
      continue;
    }

    const lang = c.clients?.preferred_language ?? "en";
    const treatment = c.treatments
      ? (c.treatments[`name_${lang}`] ?? c.treatments.name_en)
      : "treatment";
    const remaining = c.total_sessions - c.completed_sessions;
    const text = nudgeText(lang, treatment, remaining);

    const sid = process.env[`WHATSAPP_REBOOK_CONTENT_SID_${lang.toUpperCase()}`];
    const res = sid
      ? await sendWhatsAppTemplate(c.clients!.phone, sid, { 1: treatment })
      : await sendWhatsAppMessage(c.clients!.phone, text);

    if (res.ok) {
      await supabase
        .from("treatment_courses")
        .update({ last_nudge_at: new Date(now).toISOString() })
        .eq("id", c.id);
    }
    await logNotification(supabase, {
      client_id: c.client_id,
      type: "rebook",
      status: res.ok ? "sent" : "failed",
      error: res.error,
      content: text,
    });
    sent.push({ course: c.id, ok: res.ok, error: res.error });
  }

  return NextResponse.json({
    checked: open.length,
    nudged: sent,
    ...(coursesErr ? { errors: [`courses: ${coursesErr.message}`] } : {}),
  });
}

export async function GET(req: NextRequest) {
  return handle(req);
}
export async function POST(req: NextRequest) {
  return handle(req);
}
