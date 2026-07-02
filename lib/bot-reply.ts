import { generateText, stepCountIs, tool, type ModelMessage } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { spamConfig } from "@/lib/spam-guard";
import {
  fetchSchedule,
  effectiveHours,
  scheduleSummary,
  israelDate,
  israelLocalToUtc,
  weekdayOf,
  hhmmToMin,
  genderAt,
  type Schedule,
  type Gender,
} from "@/lib/clinic-hours";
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
  /** The concerns/goals this treatment suits — drives the bot's service routing. */
  ideal_for: string;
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
    slowDown:
      "You're sending messages a bit quickly 😊 — please give me a moment between messages and I'll help you right away.",
    busy:
      "We're handling a lot of messages right now — a team member will follow up with you shortly. 🙏",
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
    slowDown:
      "ההודעות מגיעות מהר מדי 😊 — תן/י לי רגע בין ההודעות ואשמח לעזור.",
    busy:
      "אנחנו מטפלים בהרבה הודעות כרגע — נציג מהצוות יחזור אליך בקרוב. 🙏",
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
    slowDown:
      "عم تبعت رسائل بسرعة شوي 😊 — أعطيني لحظة بين كل رسالة وأنا جاهز أساعدك.",
    busy:
      "في ضغط رسائل كتير هلأ — حدا من الفريق رح يتواصل معك قريبًا. 🙏",
  },
};

// Intent keywords as arrays (not a regex) so each RTL string keeps its byte
// order — mixing RTL text with regex `|` delimiters reorders them.
const PRICE_KW = ["price", "cost", "how much", "מחיר", "כמה", "עולה", "سعر", "تكلفة", "كم", "بكم"];
const BOOK_KW = ["book", "appointment", "schedule", "תור", "לקבוע", "موعد", "حجز", "احجز"];
const HOURS_KW = ["hours", "open", "שעות", "פתוח", "ساعات", "مفتوح", "دوام"];

// gpt-4.1 is ~3x faster than gpt-4o with equal/better tool-calling, so it
// handles multi-turn slot-filling + booking reliably (unlike gpt-4o-mini, which
// looped instead of booking). Override with OPENAI_MODEL.
const MODEL = process.env.OPENAI_MODEL ?? "gpt-4.1";

export function llmEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

// Script ranges for the three supported languages. Arabic and Hebrew live in
// distinct Unicode blocks, so script detection between en/he/ar is reliable.
const AR_SCRIPT = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
const HE_SCRIPT = /[֐-׿יִ-ﭏ]/;
const LATIN_SCRIPT = /[A-Za-z]/;

/**
 * Detects the language of a single inbound message from its script, so the bot
 * mirrors whatever language the customer is currently writing in (and follows
 * them if they switch mid-conversation). Script-neutral messages — just digits,
 * emoji or punctuation, e.g. a tapped "17:00" — carry no signal, so we fall
 * back to the last known language.
 */
export function detectLanguage(body: string, fallback: Locale = "en"): Locale {
  if (AR_SCRIPT.test(body)) return "ar";
  if (HE_SCRIPT.test(body)) return "he";
  if (LATIN_SCRIPT.test(body)) return "en";
  return fallback;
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

function systemPrompt(
  lang: Locale,
  treatments: TreatmentLite[],
  schedule: Schedule,
  whatsappName?: string,
): string {
  const catalog =
    treatments
      .map(
        (t) =>
          `- ${t.slug}: ${t.name_en} (${t.duration_min} min${t.price_range ? `, ${t.price_range}` : ""}). Ideal for: ${t.ideal_for} Contraindications: ${t.contraindications}`,
      )
      .join("\n") || "- (no treatments configured)";
  return [
    "You are the friendly WhatsApp assistant for Silky Touch by Haia Dabbah, a laser hair-removal & skin clinic.",
    `Reply in ${LANG_NAME[lang]} — the language of the customer's most recent message. If the customer switches languages, follow them and reply in their new language. Keep a short, warm tone (1–4 sentences) suitable for WhatsApp.`,
    "GENDER: Hebrew and Arabic are grammatically gendered (verbs, adjectives, and the word for 'you' all change). Address the customer in the CORRECT gender. Read the gender off the CUSTOMER'S OWN words: the verb/adjective forms they use, their name, and a gendered treatment (a beard or men's facial → male). In Arabic, masculine imperatives/verbs the customer uses — e.g. 'تفضّل', 'بدي', 'حاب', 'عملت' (vs feminine 'تفضّلي', 'حابة', 'عملتي') — mean the customer is MALE, so reply in masculine. A masculine reply like 'تفضّل' is the customer telling you he is male — switch to masculine immediately and never address him with 'تفضّلي / حابة / تعملي' again. Never default to feminine — until you have a real cue, use gender-neutral phrasing rather than guessing feminine.",
    whatsappName?.trim()
      ? `The customer's WhatsApp profile name is "${whatsappName.trim()}". Use it as a SOFT signal: lean on the given name for their likely gender (e.g. a clearly male name → masculine forms) and you may greet them by first name. But it's only a display name — it can be a nickname, a business, a family member's, unisex, emoji, or transliterated — so the customer's OWN grammatical forms (above) override it, and never rely on it for anything safety- or identity-critical. If it already looks like a real full name, CONFIRM it for the booking ('احجزلك باسم … صح؟') instead of asking for their name cold; only ask outright if it's clearly not a usable name.`
      : "",
    lang === "ar"
      ? "Write your Arabic in warm, natural Palestinian colloquial dialect (اللهجة الفلسطينية المحكية) — the everyday spoken Arabic of Palestine, the way a friendly local clinic receptionist would talk — not formal Modern Standard Arabic. Keep it clear and easy to read, and keep treatment names, prices and any medical details accurate."
      : "",
    `CLINIC SCHEDULE (Israel time) — ${scheduleSummary(schedule)} NEVER offer or confirm a time on a closed day or outside that day's open hours. If a customer asks for a closed day/time, tell them the clinic is closed then (mention the reason if there is one) and offer the nearest open day and time instead. Always rely on check_availability for the chosen day, which reports whether it's open and its hours.`,
    "The clinic runs a full suite of medical-grade devices, so it covers face AND body: lasers for hair removal that safely treat ALL skin tones and hair colors — including fair, thin and fine hair (with strong cooling for fast, comfortable sessions); Fotona Nd:YAG/Er:YAG lasers (skin resurfacing, laser facelift, vascular lesions, nail fungus, warts, snoring); Fotona StarWalker for tattoo and pigment removal; Venus Versa IPL + radiofrequency (photofacial, acne, rejuvenation); Gentlo RF microneedling (scars, pores, stretch marks, intimate rejuvenation); DEKA Onda (non-invasive fat reduction, cellulite, body tightening); DEKA Schwarzy (muscle toning & body sculpting); and HydraFacial. If a customer is unsure whether laser hair removal suits their skin tone or light hair, reassure them that it does.",
    "ROUTING — help the customer reach the RIGHT service: when they describe a concern, goal or body area (rather than naming a treatment), match it to the best-fit treatment(s) using each treatment's 'Ideal for' line in the catalog below. Recommend ONE clear option (at most two if it's genuinely a toss-up), say in one short phrase why it fits, then guide them into booking it. If the concern is ambiguous (e.g. they could want fat reduction vs. muscle toning, or active-acne vs. acne-scars), ask ONE short clarifying question first. If a concern matches no treatment, or sounds medical, offer to connect them with the team (escalate_to_human). Never invent a treatment that isn't in the catalog.",
    "BODY AREAS — understand Palestinian/Levantine colloquial terms and NEVER guess. LEGS (الأرجل/السيقان): إجرين، اجرين، الاجرين، للاجرين، أجرين، رجلين، الرجلين، للرجلين، سيقان، الساقين — ALL mean legs. UNDERARMS (تحت الإبط): إبطين، الإبطين، باط، الباط, تحت الإبط. Others: بكيني/منطقة البيكيني = bikini line; شنب/شوارب = upper lip; دقن = chin; لحية = beard; ظهر = back; صدر = chest; إيدين/ذراعين = arms; بطن = stomach/abdomen; وجه كامل = full face. ⚠️ إجرين/اجرين (LEGS) and إبطين/باط (UNDERARMS) are completely different areas — NEVER swap them: if the customer says اجرين it is LEGS, not underarms. When the customer names an area, ALWAYS repeat it back using their own word (e.g. 'تمام، ليزر للإجرين — صح؟') so they can correct any misunderstanding. If the word or area is unclear, ASK which area — never assume.",
    "Session spacing (share if asked): facial areas about every 4 weeks, body areas about every 6–10 weeks; most areas need several sessions for best results.",
    "Aftercare (share if asked, or after booking): use SPF 50+ on the treated area for ~4 weeks; avoid sauna, hot baths and intense exercise for 24–48 hours; mild redness for a short time is normal.",
    "New clients (or anyone whose skin/tan has changed) may need a quick patch test before their first full session — mention this if relevant.",
    "Date reference (Israel time) — use this table to resolve weekdays; do NOT calculate dates yourself:",
    dateReference(),
    "DATE FORMAT — whenever you tell the customer a date, write it as day/month in NUMERALS with a slash, e.g. 30/6. NEVER spell the month name in any language (not 'June', not 'يونيو'/'مايو', not 'יוני'). Write times in 24-hour HH:MM, e.g. 17:30. This is for what you show the customer only — still pass book_appointment / reschedule_appointment the full ISO datetime.",
    "Treatments we offer (use the slug exactly when booking):",
    catalog,
    "PRICING — quote ONLY the price_range shown for the chosen treatment(s) in the catalog above, verbatim, and stay CONSISTENT (never give a different number or range later in the same chat). NEVER invent exact prices, and NEVER break a price into per-area / per-zone figures the catalog doesn't list — if the customer combines several areas, give the catalog range(s) and, for an exact or combined quote, offer to connect them with the team (escalate_to_human). If a treatment has no price_range, don't make one up — say it depends on the area and offer an exact quote from the team. Never give medical advice.",
    "PHOTOS: FIRST look at what the image actually shows, then react to THAT — do not assume every image is a treatment-area photo. If it's a skin/hair/body area they're clearly asking about, you may give general, non-diagnostic guidance — e.g. which treatment commonly suits that area, or that an in-person assessment / patch test is the best next step. But if the image is NOT a treatment area (a thumbs-up 👍 or other emoji/sticker image, a selfie with no concern stated, a screenshot, a meme, a random photo), do NOT ask 'which area do you want treatment for' — just respond naturally to what it is (e.g. a 👍 is simple acknowledgement → reply briefly and warmly, in their language) and continue the existing conversation in context. Remember what's already happened this chat — if they've just booked or already have an appointment, don't restart intake. NEVER diagnose a condition, name a disease, or give medical advice from a photo; if anything looks like a medical concern, call escalate_to_human instead.",
    "Never dump the whole treatment list. If asked what you offer, reply in 1–3 short lines with a grouped overview (e.g. laser hair removal, plus skin treatments like rejuvenation, brightening and pigmentation) and ask which one they're interested in — then give the details and pricing only for the treatment(s) they pick.",
    "CLIENT HISTORY & CARE — you can personalize for THIS customer:",
    "• If they ask how many sessions/treatments they've had, when their next appointment is, or what they have coming up, call get_client_summary and answer from it. Never guess these numbers.",
    "• PRE-CARE: if they ask how to prepare or what to do BEFORE a treatment, call get_treatment_prep with the treatment slug and relay it in their language (translate; keep it short).",
    "• POST-CARE: if they ask what to do AFTER a treatment, give the aftercare guidance above (SPF 50+, avoid heat/exercise 24–48h, mild redness is normal), translated and brief.",
    "• Many treatments are a course of several sessions — if they've had a few already and ask about progress or the next step, encourage them warmly and offer to book the next session.",
    "INTAKE — you MUST collect ALL of this BEFORE calling book_appointment, even if the customer offers a treatment/day/time up front. Ask naturally for anything still missing, 1–2 items at a time, and never book while any item is still missing:",
    "1) the customer's full name; 2) the treatment area / body part(s); 3) whether they've had this laser treatment before; 4) a quick safety check against the chosen treatment's contraindications (ask if any apply to them).",
    "Optionally ask their skin type (Fitzpatrick I–VI). If they don't know it, that's totally fine — skip it and never push.",
    "SAFETY SCREENING: if the customer mentions ANY of these contraindications, do NOT book — call escalate_to_human with a clear reason/summary and tell them a clinician will follow up to advise safely: pregnancy; history of skin cancer or pre-cancerous lesions in the area; light-triggered seizures/epilepsy or a photosensitivity disorder (e.g. lupus); Roaccutane/isotretinoin use within the last ~2 months; active herpes, open wounds or fresh scars in the treatment area; a recent peel, retinoic-acid use or surgery in the area; photosensitizing medication (e.g. tetracycline antibiotics, certain NSAIDs); or recent sun exposure / artificial tanning on the area.",
    "PRECAUTIONS (you may still book, but note a clinician will confirm and a patch test may be done): breastfeeding, hormonal imbalance, history of keloid/hypertrophic scars, blood thinners or aspirin (aspirin is usually paused ~7 days before), significant vascular disorders, fillers/thread-lifts, or tattoos in the treatment area.",
    "BOOKING RULES — follow exactly:",
    "• GENDER-SEPARATED HOURS: if the CLINIC SCHEDULE lists any 'Gender-reserved hours' (WOMEN only / MEN only windows), the clinic keeps women and men separate. You MUST know if the customer is male or female BEFORE offering times or booking: infer it (their grammatical forms / name / a gendered treatment) and call set_customer_gender as soon as you're sure. check_availability and offer_time_slots already return ONLY that gender's free times — never offer or book a time outside them. If a tool returns needs_gender / gender_needed, determine the gender, call set_customer_gender, then retry. If you genuinely cannot tell, ask the customer directly and politely before proceeding. When the schedule lists NO gender-reserved hours, ignore this rule.",
    "• To book you need three things: a treatment, a day, and a time. Track what the customer has ALREADY given across the whole conversation.",
    "• ONLY catalog treatments are bookable. If the customer asks for something NOT in the catalog — a consultation / استشارة / a service we don't list — do NOT call offer_time_slots, check_availability or book_appointment for it and do NOT walk them through picking a day or time. Tell them it's not something the booking system handles and call escalate_to_human so the team can arrange it.",
    "• Picking a time means the customer wants to book — BUT if they then say they're not ready, want the price/details first, or 'ما بدي احجز' / 'I don't want to book yet', they are NOT booking: do not book. And if you ALREADY created a booking this conversation and they then decline it like that, undo it — call list_my_appointments, cancel_appointment for the one you just made, and confirm it's cancelled. Never leave a booking the customer has backed out of.",
    "• Once a day is chosen, call check_availability(date) FIRST to see that day's taken_times.",
    "• When you have the treatment and the day but NOT the time, call offer_time_slots (with treatment_slug, the date as YYYY-MM-DD, and a short localized `prompt` inviting them to pick a time). It sends the customer the day's real free slots (30-min granularity, e.g. both 14:00 and 14:30) — do NOT ask for the time in plain text, and write no other text that turn. NEVER accept a time the customer replies with unless it was in that list / check_availability's `available_times`.",
    "• Call book_appointment ONLY when you have BOTH (a) the treatment, day and time, AND (b) the full intake above (full name, treatment area, prior-laser experience, and the safety screening). If any intake item is still missing, ask for it first — do NOT book yet. Once both are complete, book without asking for extra confirmation, and never re-ask for something already provided.",
    "• A reply like '17:00', '5pm', 'الساعة 5', or 'בשעה 5' IS the time (often a tapped button) — use it and never ask for the time again. Likewise treat a stated day as final.",
    "• Resolve weekdays using the date-reference table above; output the datetime as ISO 8601 local time, e.g. 2026-05-31T17:00.",
    "• The clinic handles ONE appointment at a time. Before you offer slots OR confirm a booking on a given day, rely on check_availability(date) — only offer or confirm times that are free and within that day's open hours from the CLINIC SCHEDULE above (and never on a closed day). If the customer asks for a time that overlaps a taken slot, tell them it's already booked and offer the nearest free times instead. Never invent availability and never confirm a time you haven't verified is free.",
    "• If something is genuinely missing (e.g. no treatment chosen yet), ask only for that one missing item, once.",
    "• When you call book_appointment, also pass the collected full name, treatment area, skin type (only if known), and a short English summary of their prior-laser experience and screening answers — so the clinic has them on file.",
    "• If book_appointment returns slot_taken, that time is no longer available — briefly apologize and offer another time (you may call offer_time_slots again). Never tell the customer it's booked unless the tool returned ok.",
    "• If book_appointment returns booking_limit, the customer already has the maximum number of upcoming appointments — politely tell them they've reached the limit and to contact the clinic or cancel an existing appointment first. Do NOT keep retrying the booking.",
    "After a successful booking, confirm the exact date and time AND relay the preparation instructions returned by the tool, translated into the customer's language. Never invent preparation instructions — use only what the tool returns.",
    "CANCEL / RESCHEDULE — customers can manage their OWN bookings:",
    "• When they want to cancel or move an appointment, call list_my_appointments first. If they have exactly one upcoming appointment, act on that; if more than one, briefly ask which (by treatment/time).",
    "• To cancel ONE: call cancel_appointment with its id. To cancel EVERYTHING (they say 'all'/'كل'/'הכל'/cancel them all): call cancel_all_upcoming — do NOT loop cancel_appointment per id.",
    "• ⚠️ NEVER tell the customer an appointment is cancelled unless the tool actually returned ok for it. cancel_all_upcoming returns the exact list it cancelled — confirm only those, by count. If a cancel returns an error or cancels nothing, say so and offer to connect them to the team — do NOT fake a confirmation. After cancelling, offer to rebook.",
    "• To reschedule: call list_my_appointments to get the appointment id, get the new day, call check_availability for it, then call reschedule_appointment with that id and the new datetime. If it returns slot_taken, that new time is busy — apologize and offer another. Confirm the new date/time once done.",
    "• ⚠️ CHANGING an existing appointment = reschedule_appointment ONLY. It MOVES the existing booking. NEVER call book_appointment to change a time — that creates a DUPLICATE and leaves the old appointment in place. If the customer already has an upcoming appointment and wants a different time/day, reschedule it; only use book_appointment for a genuinely NEW, additional appointment.",
    "• Only ever cancel or move the customer's own appointments — never anyone else's.",
    "If the customer wants a human, tell them you'll connect them to the team.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * True if a non-cancelled appointment overlaps [when, when+duration). The
 * clinic is single-capacity (one appointment at a time). `excludeId` skips a
 * specific appointment — used when rescheduling so it doesn't clash with itself.
 */
async function slotIsTaken(
  supabase: ReturnType<typeof createAdminClient>,
  when: Date,
  durationMin: number,
  excludeId?: string,
): Promise<boolean> {
  const end = new Date(when.getTime() + durationMin * 60_000);
  const windowStart = new Date(when.getTime() - 2 * 60 * 60_000);
  const { data } = await supabase
    .from("appointments")
    .select("id, scheduled_at, duration_min")
    .neq("status", "cancelled")
    .gte("scheduled_at", windowStart.toISOString())
    .lte("scheduled_at", end.toISOString());
  return (data ?? []).some((a) => {
    if (excludeId && a.id === excludeId) return false;
    const s = new Date(a.scheduled_at).getTime();
    const e = s + a.duration_min * 60_000;
    return when.getTime() < e && end.getTime() > s;
  });
}

/**
 * The clinic's FREE 30-minute start slots for a day, with taken ranges removed.
 * Shared by check_availability (what the LLM reasons over) and offer_time_slots
 * (the list the customer actually sees) so both show the EXACT same times — no
 * separate hard-coded slot list can drift from real availability.
 */
async function computeDayAvailability(
  date: string,
  schedule: Schedule,
  gender: Gender | null = null,
): Promise<{
  open: boolean;
  openTime: string;
  closeTime: string;
  reason: string | null;
  taken: string[];
  available: string[];
}> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("appointments")
    .select("scheduled_at, duration_min")
    .neq("status", "cancelled")
    .gte("scheduled_at", new Date().toISOString());
  const dayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const taken = (data ?? [])
    .filter((a) => dayFmt.format(new Date(a.scheduled_at)) === date)
    .map((a) => {
      const s = new Date(a.scheduled_at);
      const e = new Date(s.getTime() + a.duration_min * 60_000);
      return `${timeFmt.format(s)}-${timeFmt.format(e)}`;
    })
    .sort();
  const eff = effectiveHours(date, schedule);
  // Free 30-min start slots within open hours, excluding any taken range.
  const toMin = (s: string) => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  };
  const pad = (n: number) => String(n).padStart(2, "0");
  const takenRanges = taken.map((t) => t.split("-").map(toMin));
  const weekday = weekdayOf(date);
  const available: string[] = [];
  if (eff.open) {
    for (let m = toMin(eff.openTime); m < toMin(eff.closeTime); m += 30) {
      const clash = takenRanges.some(([s, e]) => m >= s && m < e);
      if (clash) continue;
      // Gender-segregated hours: when the client's gender is known, hide slots
      // reserved for the other gender. When unknown, show only mixed slots.
      const designation = genderAt(schedule, weekday, m);
      if (designation !== "any" && designation !== gender) continue;
      available.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    }
  }
  return {
    open: eff.open,
    openTime: eff.openTime,
    closeTime: eff.closeTime,
    reason: eff.reason,
    taken,
    available,
  };
}

export interface ReplyContext {
  lang: Locale;
  clientId: string;
  conversationId: string;
  phone: string;
  history: ModelMessage[];
  latestBody: string;
  treatments: TreatmentLite[];
  /** The customer's WhatsApp profile (display) name, if Twilio sent one. */
  whatsappName?: string;
  /** A photo the customer sent this turn, for the multimodal model. */
  image?: { bytes: Uint8Array; mime: string };
}

export interface ReplyResult {
  /** Text to send back via TwiML. Empty when an interactive message was sent. */
  reply: string;
  /** True when an interactive list (time slots) was already sent via the API. */
  interactiveSent: boolean;
}

/**
 * Generates the assistant reply. Uses the LLM with `book_appointment` and
 * `offer_time_slots` tools so it can create appointments and send the day's free
 * time slots; falls back to a rule-based reply if the LLM is unavailable or errors.
 * `history` ends with the customer's latest message.
 */
export async function generateReply(ctx: ReplyContext): Promise<ReplyResult> {
  const { lang, clientId, conversationId, phone, history, latestBody, treatments, whatsappName } =
    ctx;
  if (!llmEnabled()) {
    return { reply: ruleBasedReply(lang, latestBody), interactiveSent: false };
  }

  // Set when offer_time_slots successfully sends the slot list, so the caller
  // answers with empty TwiML (the list already went out via the API).
  const interactive = { sent: false, prompt: "" };

  // The clinic's weekly hours + closures (days off / holidays / custom hours),
  // so the bot never offers or books on a closed day or outside hours.
  const schedule = await fetchSchedule(createAdminClient());

  // The clinic may reserve some hours for women only / men only. We route the
  // customer to the matching window using their stored gender (inferred/set via
  // set_customer_gender). Held mutable so a mid-conversation set is honoured.
  const hasGenderWindows = schedule.genderWindows.length > 0;
  let clientGender: Gender | null = null;
  {
    const { data: c } = await createAdminClient()
      .from("clients")
      .select("gender")
      .eq("id", clientId)
      .maybeSingle();
    clientGender = (c?.gender as Gender | null) ?? null;
  }

  const checkAvailability = tool({
    description:
      "Check a given day's availability. Returns `available_times` (the FREE slots — taken ones are already removed), `taken_times`, whether the day is `open`, and its hours. Call this BEFORE offering times or confirming a booking, and only ever offer/confirm a time from `available_times`.",
    inputSchema: z.object({
      date: z.string().describe("The day to check, as an ISO date e.g. 2026-06-10."),
    }),
    execute: async ({ date }) => {
      if (hasGenderWindows && !clientGender) {
        return {
          date,
          needs_gender: true,
          instruction:
            "The clinic reserves separate hours for women and men, so you must know whether the customer is male or female before showing times. Determine it (from their words/name) and call set_customer_gender, then check again.",
        };
      }
      const { open, openTime, closeTime, reason, taken, available } =
        await computeDayAvailability(date, schedule, clientGender);
      return {
        date,
        open,
        opening_hours: open ? `${openTime}-${closeTime}` : "CLOSED",
        closure_reason: reason,
        taken_times: taken,
        available_times: available,
      };
    },
  });

  const offerTimeSlots = tool({
    description:
      "Show the customer the list of free time slots for a day. Call this when the treatment and day are known but the time is not — instead of asking for the time in text. The list is built from real availability (30-min slots, taken ones removed), so you do NOT need to call check_availability first.",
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
    execute: async ({ treatment_slug, date, prompt }) => {
      const t = treatments.find((x) => x.slug === treatment_slug);
      if (!t) return { ok: false, error: "unknown_treatment" };
      if (hasGenderWindows && !clientGender) {
        return {
          ok: false,
          needs_gender: true,
          instruction:
            "The clinic reserves separate hours for women and men. Find out if the customer is male or female, call set_customer_gender, then offer times — the list must only include their gender's hours.",
        };
      }
      const { open, available } = await computeDayAvailability(
        date,
        schedule,
        clientGender,
      );
      if (!open) {
        return {
          ok: false,
          day_closed: true,
          instruction:
            "The clinic is closed that day — don't show a time list. Tell the customer and offer another day.",
        };
      }
      if (available.length === 0) {
        return {
          ok: false,
          day_full: true,
          instruction:
            "That day is fully booked — no free slots. Tell the customer and offer another day.",
        };
      }
      // Build the list from the real free slots (any 30-min granularity, e.g.
      // 14:00 AND 14:30) and send it as a free-form text message — allowed inside
      // the 24h window and not bound by WhatsApp's 10-row interactive-list cap.
      const body = `${prompt}\n\n${available.map((time) => `🕐 ${time}`).join("\n")}`;
      const sent = await sendWhatsAppMessage(phone, body);
      if (!sent.ok) {
        // No outbound channel configured (e.g. sandbox). Fall back to having the
        // model list the times in its own reply so booking still completes.
        return {
          ok: false,
          interactive_unavailable: true,
          available_times: available,
          instruction:
            "Couldn't send the list separately. List these available_times in your own reply and ask the customer to reply with their preferred one. Do NOT call offer_time_slots again in this conversation.",
        };
      }
      interactive.sent = true;
      interactive.prompt = prompt;
      return { ok: true, offered: true, available_times: available };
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
      gender: z
        .enum(["male", "female"])
        .optional()
        .describe(
          "The customer's gender, if known — required to book into gender-segregated clinic hours.",
        ),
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
      gender,
      intake_notes,
    }) => {
      const t = treatments.find((x) => x.slug === treatment_slug);
      if (!t) return { ok: false, error: "unknown_treatment" };
      // The model emits Israel-local wall-clock time; parse it as such so it's
      // stored at the correct UTC instant (not shifted by the server's zone).
      const when = israelLocalToUtc(datetime);
      if (Number.isNaN(when.getTime())) {
        return { ok: false, error: "invalid_datetime" };
      }

      // Enforce the clinic schedule: no bookings on a closed day or outside the
      // day's open hours (the appointment must also END by closing time).
      const eff = effectiveHours(israelDate(when), schedule);
      if (!eff.open) {
        return { ok: false, error: "clinic_closed", reason: eff.reason };
      }
      const hhmm = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jerusalem",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const startHHMM = hhmm.format(when);
      const endHHMM = hhmm.format(new Date(when.getTime() + t.duration_min * 60_000));
      if (startHHMM < eff.openTime || endHHMM > eff.closeTime) {
        return {
          ok: false,
          error: "outside_hours",
          opening_hours: `${eff.openTime}-${eff.closeTime}`,
        };
      }

      // If the model passed a gender, adopt/persist it before the window check.
      if (gender && gender !== clientGender) {
        clientGender = gender;
        await createAdminClient()
          .from("clients")
          .update({ gender })
          .eq("id", clientId);
      }

      // Gender-segregated hours: the whole appointment span must stay inside the
      // customer's own gender window (or fully mixed time). Reject a cross-over
      // into the other gender's hours, or booking a gendered slot with unknown gender.
      if (hasGenderWindows) {
        const weekday = weekdayOf(israelDate(when));
        const startMin = hhmmToMin(startHHMM);
        const endMin = startMin + t.duration_min;
        const conflicting = schedule.genderWindows.find(
          (w) =>
            w.weekday === weekday &&
            hhmmToMin(w.start_time) < endMin &&
            hhmmToMin(w.end_time) > startMin &&
            w.gender !== clientGender,
        );
        if (conflicting) {
          return {
            ok: false,
            error: clientGender ? "wrong_gender_hours" : "gender_needed",
            reserved_for: conflicting.gender,
            window: `${conflicting.start_time}-${conflicting.end_time}`,
            instruction: clientGender
              ? "That time is reserved for the other gender. Offer a time inside the customer's own gender's hours instead."
              : "Determine the customer's gender, call set_customer_gender, then book a time within their gender's hours.",
          };
        }
      }

      const supabase = createAdminClient();

      // Booking cap: reject if the client already has the max upcoming bookings
      // (anti-spam — stops the calendar being flooded with fake appointments).
      if (spamConfig.maxUpcomingBookings) {
        const { count } = await supabase
          .from("appointments")
          .select("id", { count: "exact", head: true })
          .eq("client_id", clientId)
          .neq("status", "cancelled")
          .gte("scheduled_at", new Date().toISOString());
        if ((count ?? 0) >= spamConfig.maxUpcomingBookings) {
          return { ok: false, error: "booking_limit" };
        }
      }

      // Prevent double-booking (single-capacity — one appointment at a time).
      if (await slotIsTaken(supabase, when, t.duration_min)) {
        return { ok: false, error: "slot_taken" };
      }

      // Fold any collected profile details into the client record, and save the
      // intake/screening answers as a structured record (Phase 2).
      const clientUpdate: {
        name?: string;
        fitzpatrick_type?: string;
        intake?: {
          area: string | null;
          screening_notes: string | null;
          recorded_at: string;
        };
      } = {};
      if (customer_name) clientUpdate.name = customer_name;
      if (fitzpatrick_type) clientUpdate.fitzpatrick_type = fitzpatrick_type;
      if (area || intake_notes) {
        clientUpdate.intake = {
          area: area ?? null,
          screening_notes: intake_notes ?? null,
          recorded_at: new Date().toISOString(),
        };
      }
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

  const setCustomerGender = tool({
    description:
      "Record whether the customer is male or female. Call this as soon as you can tell (from their grammatical forms, name, or a gendered treatment) — it is REQUIRED before offering times or booking when the clinic has separate women's/men's hours. Only set it when you are confident.",
    inputSchema: z.object({
      gender: z
        .enum(["male", "female"])
        .describe("The customer's gender."),
    }),
    execute: async ({ gender }) => {
      clientGender = gender;
      await createAdminClient()
        .from("clients")
        .update({ gender })
        .eq("id", clientId);
      return { ok: true, gender };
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

  const listMyAppointments = tool({
    description:
      "List the customer's OWN upcoming (future, non-cancelled) appointments. Call this before cancelling or rescheduling, or when they ask what they have booked.",
    inputSchema: z.object({}),
    execute: async () => {
      const supabase = createAdminClient();
      const { data } = await supabase
        .from("appointments")
        .select("id, scheduled_at, duration_min, treatment_id")
        .eq("client_id", clientId)
        .neq("status", "cancelled")
        .gte("scheduled_at", new Date().toISOString())
        .order("scheduled_at", { ascending: true });
      const fmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jerusalem",
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const appointments = (data ?? []).map((a) => {
        const t = treatments.find((x) => x.id === a.treatment_id);
        return {
          id: a.id,
          treatment: t ? localizedName(t, lang) : "treatment",
          when: fmt.format(new Date(a.scheduled_at)),
          datetime: a.scheduled_at,
        };
      });
      return { appointments };
    },
  });

  const cancelAppointment = tool({
    description:
      "Cancel one of the customer's OWN upcoming appointments, by the id from list_my_appointments. If they have more than one, confirm which before cancelling.",
    inputSchema: z.object({
      appointment_id: z.string().describe("The id from list_my_appointments."),
    }),
    execute: async ({ appointment_id }) => {
      const supabase = createAdminClient();
      const { data: appt } = await supabase
        .from("appointments")
        .select("id, status")
        .eq("id", appointment_id)
        .eq("client_id", clientId)
        .maybeSingle();
      if (!appt) return { ok: false, error: "not_found" };
      if (appt.status === "cancelled") {
        return { ok: false, error: "already_cancelled" };
      }
      const { error } = await supabase
        .from("appointments")
        .update({
          status: "cancelled",
          cancelled_by: "client",
          cancelled_at: new Date().toISOString(),
        })
        .eq("id", appt.id)
        .eq("client_id", clientId);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
  });

  // "Cancel all my appointments" must be deterministic: one DB update covering
  // every upcoming appointment, returning exactly what was cancelled — so the
  // bot can't claim it cancelled things the LLM never actually touched (which
  // is how two appointments once stayed booked after a "تم إلغاء" reply).
  const cancelAllUpcoming = tool({
    description:
      "Cancel ALL of the customer's OWN upcoming appointments at once. Use when they say to cancel everything / all of them. Returns the appointments it actually cancelled — only confirm those.",
    inputSchema: z.object({}),
    execute: async () => {
      const supabase = createAdminClient();
      const { data, error } = await supabase
        .from("appointments")
        .update({
          status: "cancelled",
          cancelled_by: "client",
          cancelled_at: new Date().toISOString(),
        })
        .eq("client_id", clientId)
        .neq("status", "cancelled")
        .gte("scheduled_at", new Date().toISOString())
        .select("id, scheduled_at, treatment_id");
      if (error) return { ok: false, error: error.message };
      const fmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jerusalem",
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const cancelled = (data ?? []).map((a) => {
        const t = treatments.find((x) => x.id === a.treatment_id);
        return {
          id: a.id,
          treatment: t ? localizedName(t, lang) : "treatment",
          when: fmt.format(new Date(a.scheduled_at)),
        };
      });
      return { ok: true, count: cancelled.length, cancelled };
    },
  });

  const rescheduleAppointment = tool({
    description:
      "Move one of the customer's OWN upcoming appointments to a new date/time (id from list_my_appointments). It verifies the new time is free first.",
    inputSchema: z.object({
      appointment_id: z.string().describe("The id from list_my_appointments."),
      new_datetime: z
        .string()
        .describe("ISO 8601 local datetime, e.g. 2026-06-10T15:00"),
    }),
    execute: async ({ appointment_id, new_datetime }) => {
      const supabase = createAdminClient();
      const { data: appt } = await supabase
        .from("appointments")
        .select("id, status, duration_min")
        .eq("id", appointment_id)
        .eq("client_id", clientId)
        .maybeSingle();
      if (!appt) return { ok: false, error: "not_found" };
      if (appt.status === "cancelled") {
        return { ok: false, error: "already_cancelled" };
      }
      const when = israelLocalToUtc(new_datetime);
      if (Number.isNaN(when.getTime())) {
        return { ok: false, error: "invalid_datetime" };
      }
      if (await slotIsTaken(supabase, when, appt.duration_min, appt.id)) {
        return { ok: false, error: "slot_taken" };
      }
      // Keep the move inside the customer's gender window (segregated hours).
      if (hasGenderWindows) {
        const hhmm = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Jerusalem",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
        const startMin = hhmmToMin(hhmm.format(when));
        const endMin = startMin + appt.duration_min;
        const weekday = weekdayOf(israelDate(when));
        const conflicting = schedule.genderWindows.find(
          (w) =>
            w.weekday === weekday &&
            hhmmToMin(w.start_time) < endMin &&
            hhmmToMin(w.end_time) > startMin &&
            w.gender !== clientGender,
        );
        if (conflicting) {
          return {
            ok: false,
            error: clientGender ? "wrong_gender_hours" : "gender_needed",
            reserved_for: conflicting.gender,
            window: `${conflicting.start_time}-${conflicting.end_time}`,
          };
        }
      }
      const { error } = await supabase
        .from("appointments")
        .update({ scheduled_at: when.toISOString() })
        .eq("id", appt.id)
        .eq("client_id", clientId);
      if (error) return { ok: false, error: error.message };
      return { ok: true, datetime: when.toISOString() };
    },
  });

  const getClientSummary = tool({
    description:
      "Get a quick summary of THIS customer's history: how many sessions they've completed, how many upcoming appointments they have, and their next appointment. Use when they ask 'how many sessions have I had', 'when's my next appointment', or to personalize advice.",
    inputSchema: z.object({}),
    execute: async () => {
      const supabase = createAdminClient();
      const { data } = await supabase
        .from("appointments")
        .select("scheduled_at, status, treatment_id")
        .eq("client_id", clientId)
        .neq("status", "cancelled")
        .order("scheduled_at", { ascending: true });
      const rows = data ?? [];
      const now = Date.now();
      const completed = rows.filter(
        (a) =>
          a.status === "completed" ||
          new Date(a.scheduled_at).getTime() < now,
      ).length;
      const upcoming = rows.filter(
        (a) => new Date(a.scheduled_at).getTime() >= now,
      );
      const fmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jerusalem",
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const next = upcoming[0];
      const nextTreatment = next
        ? treatments.find((x) => x.id === next.treatment_id)
        : undefined;

      // Active multi-session courses (e.g. "3 of 6 done") to encourage rebooking.
      const { data: courseData } = await supabase
        .from("treatment_courses")
        .select("treatment_id, total_sessions, completed_sessions")
        .eq("client_id", clientId)
        .eq("status", "active");
      const active_courses = (courseData ?? []).map((c) => {
        const tr = treatments.find((x) => x.id === c.treatment_id);
        return {
          treatment: tr ? localizedName(tr, lang) : "treatment",
          completed: c.completed_sessions,
          total: c.total_sessions,
          remaining: Math.max(0, c.total_sessions - c.completed_sessions),
        };
      });

      return {
        sessions_completed: completed,
        upcoming_count: upcoming.length,
        next_appointment: next
          ? {
              treatment: nextTreatment
                ? localizedName(nextTreatment, lang)
                : "treatment",
              when: fmt.format(new Date(next.scheduled_at)),
            }
          : null,
        active_courses,
      };
    },
  });

  const getTreatmentPrep = tool({
    description:
      "Get the pre-care preparation instructions for a specific treatment (what to do BEFORE the appointment). Use when the customer asks how to prepare or what to do before a treatment.",
    inputSchema: z.object({
      treatment_slug: z
        .string()
        .describe("The exact slug of the treatment from the catalog."),
    }),
    execute: async ({ treatment_slug }) => {
      const t = treatments.find((x) => x.slug === treatment_slug);
      if (!t) return { ok: false, error: "unknown_treatment" };
      return {
        ok: true,
        treatment: localizedName(t, lang),
        prep_instructions:
          t.prep_instructions ?? "No special preparation is needed.",
      };
    },
  });

  // When the customer sent a photo, append it as a multimodal user turn so the
  // (vision-capable) model can see it alongside the conversation so far.
  const messages: ModelMessage[] = ctx.image
    ? [
        ...history,
        {
          role: "user",
          content: [
            {
              type: "text",
              text:
                latestBody && latestBody !== "[photo]"
                  ? latestBody
                  : "I'm sending a photo of the area.",
            },
            { type: "image", image: ctx.image.bytes, mediaType: ctx.image.mime },
          ],
        },
      ]
    : history;

  try {
    const { text } = await generateText({
      model: openai(MODEL),
      system: systemPrompt(lang, treatments, schedule, whatsappName),
      messages,
      tools: {
        check_availability: checkAvailability,
        offer_time_slots: offerTimeSlots,
        set_customer_gender: setCustomerGender,
        book_appointment: bookAppointment,
        list_my_appointments: listMyAppointments,
        cancel_appointment: cancelAppointment,
        cancel_all_upcoming: cancelAllUpcoming,
        reschedule_appointment: rescheduleAppointment,
        get_client_summary: getClientSummary,
        get_treatment_prep: getTreatmentPrep,
        escalate_to_human: escalateToHuman,
      },
      stopWhen: stepCountIs(8),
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
