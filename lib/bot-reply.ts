import { generateText, stepCountIs, tool, type ModelMessage } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTimeSlots } from "@/lib/whatsapp";
import type { Locale } from "@/types/database";

export interface TreatmentLite {
  id: string;
  slug: string;
  name_en: string;
  name_he: string;
  name_ar: string;
  description: string;
  duration_min: number;
  price_range: string | null;
  prep_instructions: string | null;
  contraindications: string;
}

/**
 * Bot reply engine. Uses an LLM (Vercel AI SDK + OpenAI) when OPENAI_API_KEY is
 * set; otherwise falls back to localized rule-based replies. Either way the bot
 * answers in the customer's chosen language (en/he/ar).
 */

const LANG_NAME: Record<Locale, string> = {
  en: "English",
  he: "Hebrew",
  ar: "Arabic",
};

export const LANGUAGE_MENU =
  "👋 Welcome to Silky Touch by Haia Dabbah!\n" +
  "مرحبًا بكم في Silky Touch by Haia Dabbah!\n" +
  "ברוכים הבאים ל-Silky Touch by Haia Dabbah!\n\n" +
  "Please choose your language / اختر لغتك / בחر שפה:\n\n" +
  "1️⃣ English\n" +
  "2️⃣ עברית\n" +
  "3️⃣ العربية\n\n" +
  "Reply 1, 2 or 3.";

export const BOT: Record<Locale, Record<string, string>> = {
  en: {
    langSet: "Great — continuing in English. 🌟",
    welcome:
      "How can I help today? I can tell you about treatments, pricing and booking.",
    pricing:
      "Pricing depends on the treatment and the area treated. Which treatment are you interested in — e.g. laser hair removal, skin rejuvenation, or a facial?",
    booking:
      "Happy to help you book! Which treatment would you like, and what day/time suits you?",
    hours: "We're open Sunday–Thursday, 9:00–18:00. How can I help?",
    fallback:
      "Thanks for your message! Could you tell me a bit more about what you're looking for? (Reply 'human' anytime to reach our team.)",
    handoff:
      "Of course — I'm connecting you with a member of our team. They'll reply right here shortly. 🙏",
  },
  he: {
    langSet: "מעולה — ממשיכים בעברית. 🌟",
    welcome:
      "איך אפשר לעזור היום? אני יכול לספר לך על טיפולים, מחירים וקביעת תורים.",
    pricing:
      "המחיר תלוי בסוג הטיפול ובאזור המטופל. באיזה טיפול את/ה מתעניין/ת — למשל הסרת שיער בלייזר, חידוש עור או טיפול פנים?",
    booking: "אשמח לעזור לקבוע תור! איזה טיפול תרצה/י, ובאיזה יום ושעה נוח לך?",
    hours: "אנחנו פתוחים ראשון–חמישי, 9:00–18:00. איך אפשר לעזור?",
    fallback:
      "תודה על ההודעה! אפשר לפרט קצת יותר במה את/ה מעוניין/ת? (אפשר לכתוב 'נציג' בכל רגע כדי לדבר עם הצוות.)",
    handoff:
      "בוודאי — אני מעביר/ה אותך לנציג מהצוות שלנו. הם יחזרו אליך כאן בקרוב. 🙏",
  },
  ar: {
    langSet: "رائع — سنكمل بالعربية. 🌟",
    welcome:
      "كيف يمكنني مساعدتك اليوم؟ يمكنني إخبارك عن العلاجات والأسعار وحجز المواعيد.",
    pricing:
      "يعتمد السعر على نوع العلاج والمنطقة المُعالَجة. ما العلاج الذي تهتم به — مثل إزالة الشعر بالليزر، أو تجديد البشرة، أو تنظيف الوجه؟",
    booking:
      "يسعدني مساعدتك في الحجز! ما العلاج الذي ترغب به، وأي يوم ووقت يناسبك؟",
    hours: "نعمل من الأحد إلى الخميس، 9:00–18:00. كيف يمكنني المساعدة؟",
    fallback:
      "شكرًا لرسالتك! هل يمكنك إخباري بالمزيد عمّا تبحث عنه؟ (اكتب 'موظف' في أي وقت للتحدث مع فريقنا.)",
    handoff:
      "بالطبع — سأصلك بأحد أعضاء فريقنا، وسيردّون عليك هنا قريبًا. 🙏",
  },
};

// Intent keywords as arrays (not a regex) so each RTL string keeps its byte
// order — mixing RTL text with regex `|` delimiters reorders them.
const PRICE_KW = ["price", "cost", "how much", "מחיר", "כמה", "עולה", "سعر", "تكلفة", "كم", "بكم"];
const BOOK_KW = ["book", "appointment", "schedule", "תור", "לקבוע", "موعد", "حجز", "احجز"];
const HOURS_KW = ["hours", "open", "שעות", "פתוח", "ساعات", "مفتوح", "دوام"];

// gpt-4o handles multi-turn slot-filling + tool-calling far more reliably than
// gpt-4o-mini (which looped instead of booking). Override with OPENAI_MODEL.
const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o";

export function llmEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

/** Maps a reply (1/2/3, language name, or native script) to a locale. */
export function parseLanguageChoice(body: string): Locale | null {
  const t = body.trim().toLowerCase();
  if (t === "1" || t === "en" || t.includes("english")) return "en";
  if (t === "2" || t === "he" || t.includes("hebrew") || t.includes("עברית"))
    return "he";
  if (
    t === "3" ||
    t === "ar" ||
    t.includes("arabic") ||
    t.includes("عرب") ||
    t.includes("العربية")
  )
    return "ar";
  return null;
}

function ruleBasedReply(lang: Locale, body: string): string {
  const t = body.toLowerCase();
  const has = (kws: string[]) => kws.some((k) => t.includes(k));
  const r = BOT[lang];
  if (has(PRICE_KW)) return r.pricing;
  if (has(BOOK_KW)) return r.booking;
  if (has(HOURS_KW)) return r.hours;
  return r.fallback;
}

function localizedName(t: TreatmentLite, lang: Locale): string {
  return t[`name_${lang}`];
}

/** Exact weekday→date table (Israel time) so the LLM never miscalculates dates. */
function dateReference(): string {
  const tz = "Asia/Jerusalem";
  const wd = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: tz });
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const lines: string[] = [];
  for (let i = 0; i < 10; i++) {
    const d = new Date(Date.now() + i * 86_400_000);
    lines.push(`${wd.format(d)} ${iso.format(d)}${i === 0 ? " (today)" : ""}`);
  }
  return lines.join("\n");
}

function systemPrompt(lang: Locale, treatments: TreatmentLite[]): string {
  const catalog =
    treatments
      .map(
        (t) =>
          `- ${t.slug}: ${t.name_en} (${t.duration_min} min${t.price_range ? `, ${t.price_range}` : ""}). Contraindications: ${t.contraindications}`,
      )
      .join("\n") || "- (no treatments configured)";
  return [
    "You are the friendly WhatsApp assistant for Silky Touch by Haia Dabbah, a laser hair-removal & skin clinic.",
    `Always reply in ${LANG_NAME[lang]}, in a short, warm tone (1–4 sentences) suitable for WhatsApp.`,
    "The clinic is open Sunday–Thursday, 9:00–18:00 (Israel time).",
    "The clinic uses a medical-grade dual-wavelength laser (DEKA AGAIN PRO) that safely treats ALL skin tones and hair colors — including fair, thin and fine hair — with strong cooling for fast, comfortable sessions and minimal downtime. If a customer is unsure whether it suits their skin tone or light hair, reassure them that it does.",
    "Session spacing (share if asked): facial areas about every 4 weeks, body areas about every 6–10 weeks; most areas need several sessions for best results.",
    "Aftercare (share if asked, or after booking): use SPF 50+ on the treated area for ~4 weeks; avoid sauna, hot baths and intense exercise for 24–48 hours; mild redness for a short time is normal.",
    "New clients (or anyone whose skin/tan has changed) may need a quick patch test before their first full session — mention this if relevant.",
    "Date reference (Israel time) — use this table to resolve weekdays; do NOT calculate dates yourself:",
    dateReference(),
    "Treatments we offer (use the slug exactly when booking):",
    catalog,
    "Give rough pricing only from the list above; never invent exact prices. Never give medical advice.",
    "INTAKE — before booking, collect this (ask naturally, only for anything still missing, 1–2 items at a time):",
    "1) the customer's full name; 2) the treatment area / body part(s); 3) whether they've had this laser treatment before; 4) a quick safety check against the chosen treatment's contraindications (ask if any apply to them).",
    "Optionally ask their skin type (Fitzpatrick I–VI). If they don't know it, that's totally fine — skip it and never push.",
    "SAFETY SCREENING: if the customer mentions ANY of these contraindications, do NOT book — call escalate_to_human with a clear reason/summary and tell them a clinician will follow up to advise safely: pregnancy; history of skin cancer or pre-cancerous lesions in the area; light-triggered seizures/epilepsy or a photosensitivity disorder (e.g. lupus); Roaccutane/isotretinoin use within the last ~2 months; active herpes, open wounds or fresh scars in the treatment area; a recent peel, retinoic-acid use or surgery in the area; photosensitizing medication (e.g. tetracycline antibiotics, certain NSAIDs); or recent sun exposure / artificial tanning on the area.",
    "PRECAUTIONS (you may still book, but note a clinician will confirm and a patch test may be done): breastfeeding, hormonal imbalance, history of keloid/hypertrophic scars, blood thinners or aspirin (aspirin is usually paused ~7 days before), significant vascular disorders, fillers/thread-lifts, or tattoos in the treatment area.",
    "BOOKING RULES — follow exactly:",
    "• To book you need three things: a treatment, a day, and a time. Track what the customer has ALREADY given across the whole conversation.",
    "• When you have the treatment and the day but NOT the time, call offer_time_slots (with treatment_slug, the date as YYYY-MM-DD, and a short localized `prompt` inviting them to pick a time). This shows tappable time buttons — do NOT ask for the time in plain text, and write no other text that turn.",
    "• The moment you have all three, immediately call the book_appointment tool. Do not ask for confirmation first, and never ask again for something already provided.",
    "• A reply like '17:00', '5pm', 'الساعة 5', or 'בשעה 5' IS the time (often a tapped button) — use it and never ask for the time again. Likewise treat a stated day as final.",
    "• Resolve weekdays using the date-reference table above; output the datetime as ISO 8601 local time, e.g. 2026-05-31T17:00.",
    "• There is no real-time availability system — assume ANY time within opening hours (Sun–Thu 9:00–18:00) is bookable. NEVER claim specific slots are taken, free, or 'available'.",
    "• If something is genuinely missing (e.g. no treatment chosen yet), ask only for that one missing item, once.",
    "• When you call book_appointment, also pass the collected full name, treatment area, skin type (only if known), and a short English summary of their prior-laser experience and screening answers — so the clinic has them on file.",
    "• If book_appointment returns slot_taken, that time is no longer available — briefly apologize and offer another time (you may call offer_time_slots again). Never tell the customer it's booked unless the tool returned ok.",
    "After a successful booking, confirm the exact date and time AND relay the preparation instructions returned by the tool, translated into the customer's language. Never invent preparation instructions — use only what the tool returns.",
    "If the customer wants a human, tell them you'll connect them to the team.",
  ].join("\n");
}

export interface ReplyContext {
  lang: Locale;
  clientId: string;
  conversationId: string;
  phone: string;
  history: ModelMessage[];
  latestBody: string;
  treatments: TreatmentLite[];
}

export interface ReplyResult {
  /** Text to send back via TwiML. Empty when an interactive message was sent. */
  reply: string;
  /** True when an interactive list (time slots) was already sent via the API. */
  interactiveSent: boolean;
}

/**
 * Generates the assistant reply. Uses the LLM with `book_appointment` and
 * `offer_time_slots` tools so it can create appointments and show tappable time
 * buttons; falls back to a rule-based reply if the LLM is unavailable or errors.
 * `history` ends with the customer's latest message.
 */
export async function generateReply(ctx: ReplyContext): Promise<ReplyResult> {
  const { lang, clientId, conversationId, phone, history, latestBody, treatments } =
    ctx;
  if (!llmEnabled()) {
    return { reply: ruleBasedReply(lang, latestBody), interactiveSent: false };
  }

  // Set when offer_time_slots successfully sends the interactive list, so the
  // caller answers with empty TwiML (the list already went out via the API).
  const interactive = { sent: false, prompt: "" };

  const offerTimeSlots = tool({
    description:
      "Show the customer a tappable list of time slots. Call this when the treatment and day are known but the time is not — instead of asking for the time in text.",
    inputSchema: z.object({
      treatment_slug: z
        .string()
        .describe("The exact slug of the chosen treatment."),
      date: z.string().describe("The chosen day as ISO date, e.g. 2026-05-31."),
      prompt: z
        .string()
        .describe(
          "A short sentence in the customer's language inviting them to pick a time, mentioning the treatment and day.",
        ),
    }),
    execute: async ({ treatment_slug, prompt }) => {
      const t = treatments.find((x) => x.slug === treatment_slug);
      if (!t) return { ok: false, error: "unknown_treatment" };
      const sent = await sendTimeSlots(phone, prompt);
      if (!sent.ok) return { ok: false, error: sent.error };
      interactive.sent = true;
      interactive.prompt = prompt;
      return { ok: true, offered: true };
    },
  });

  const bookAppointment = tool({
    description:
      "Book an appointment after the customer has chosen a treatment, date and time AND you've collected their intake. Only call once those are confirmed and no contraindication applies.",
    inputSchema: z.object({
      treatment_slug: z
        .string()
        .describe("The exact slug of the chosen treatment from the catalog."),
      datetime: z
        .string()
        .describe("ISO 8601 local datetime, e.g. 2026-05-31T17:00"),
      customer_name: z
        .string()
        .optional()
        .describe("The customer's full name, if collected."),
      fitzpatrick_type: z
        .string()
        .optional()
        .describe("Skin type I–VI — only if the customer knows it; omit otherwise."),
      area: z
        .string()
        .optional()
        .describe("Treatment area / body parts, e.g. legs, underarms, full face."),
      intake_notes: z
        .string()
        .optional()
        .describe(
          "Short English summary of prior-laser experience and health-screening answers, for the clinician.",
        ),
    }),
    execute: async ({
      treatment_slug,
      datetime,
      customer_name,
      fitzpatrick_type,
      area,
      intake_notes,
    }) => {
      const t = treatments.find((x) => x.slug === treatment_slug);
      if (!t) return { ok: false, error: "unknown_treatment" };
      const when = new Date(datetime);
      if (Number.isNaN(when.getTime())) {
        return { ok: false, error: "invalid_datetime" };
      }
      const supabase = createAdminClient();

      // Prevent double-booking: reject if a non-cancelled appointment overlaps
      // the requested window (single-capacity assumption — one at a time).
      const end = new Date(when.getTime() + t.duration_min * 60_000);
      const windowStart = new Date(when.getTime() - 2 * 60 * 60_000);
      const { data: nearby } = await supabase
        .from("appointments")
        .select("scheduled_at, duration_min")
        .neq("status", "cancelled")
        .gte("scheduled_at", windowStart.toISOString())
        .lte("scheduled_at", end.toISOString());
      const overlap = (nearby ?? []).some((a) => {
        const s = new Date(a.scheduled_at).getTime();
        const e = s + a.duration_min * 60_000;
        return when.getTime() < e && end.getTime() > s;
      });
      if (overlap) return { ok: false, error: "slot_taken" };

      // Fold any collected profile details into the client record.
      const clientUpdate: { name?: string; fitzpatrick_type?: string } = {};
      if (customer_name) clientUpdate.name = customer_name;
      if (fitzpatrick_type) clientUpdate.fitzpatrick_type = fitzpatrick_type;
      if (Object.keys(clientUpdate).length > 0) {
        await supabase.from("clients").update(clientUpdate).eq("id", clientId);
      }

      const noteParts: string[] = [];
      if (area) noteParts.push(`Area: ${area}`);
      if (intake_notes) noteParts.push(intake_notes);
      const notes = noteParts.join(" | ") || null;

      const { error } = await supabase.from("appointments").insert({
        client_id: clientId,
        treatment_id: t.id,
        scheduled_at: when.toISOString(),
        duration_min: t.duration_min,
        status: "booked",
        notes,
      });
      if (error) return { ok: false, error: error.message };
      return {
        ok: true,
        treatment: localizedName(t, lang),
        datetime: when.toISOString(),
        duration_min: t.duration_min,
        prep_instructions: t.prep_instructions ?? "",
      };
    },
  });

  const escalateToHuman = tool({
    description:
      "Escalate to a human staff member — call this if the customer reports a contraindication for their chosen treatment, asks for a person, or raises something you can't safely handle.",
    inputSchema: z.object({
      reason: z
        .string()
        .describe("Short reason, e.g. 'Possible contraindication: pregnancy'."),
      summary: z
        .string()
        .describe("Brief summary of the situation for the staff member."),
    }),
    execute: async ({ reason, summary }) => {
      const supabase = createAdminClient();
      await supabase.from("handoffs").insert({
        conversation_id: conversationId,
        reason,
        summary: summary.slice(0, 280),
        priority: "high",
        status: "pending",
      });
      await supabase
        .from("conversations")
        .update({
          status: "handoff_pending",
          updated_at: new Date().toISOString(),
        })
        .eq("id", conversationId);
      return { ok: true };
    },
  });

  try {
    const { text } = await generateText({
      model: openai(MODEL),
      system: systemPrompt(lang, treatments),
      messages: history,
      tools: {
        offer_time_slots: offerTimeSlots,
        book_appointment: bookAppointment,
        escalate_to_human: escalateToHuman,
      },
      stopWhen: stepCountIs(4),
      maxOutputTokens: 400,
    });
    // If the time-slot list was sent, the caller replies with empty TwiML; we
    // still return the prompt so it can be logged to the CRM transcript.
    if (interactive.sent) {
      return { reply: interactive.prompt, interactiveSent: true };
    }
    const out = text.trim();
    return {
      reply: out || ruleBasedReply(lang, latestBody),
      interactiveSent: false,
    };
  } catch (err) {
    console.error("[bot] LLM error, falling back to rules:", err);
    return { reply: ruleBasedReply(lang, latestBody), interactiveSent: false };
  }
}
