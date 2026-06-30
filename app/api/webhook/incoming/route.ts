import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import type { ModelMessage } from "ai";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BOT,
  detectLanguage,
  generateReply,
  type TreatmentLite,
} from "@/lib/bot-reply";
import { isValidTwilioSignature } from "@/lib/twilio-signature";
import {
  fetchTwilioMedia,
  isAudioType,
  isImageType,
  transcribeAudio,
} from "@/lib/media";
import {
  checkInbound,
  clampMessage,
  globalReplyAllowed,
  recordGlobalReply,
  spamConfig,
} from "@/lib/spam-guard";
import type { Locale } from "@/types/database";

// Needs the Node runtime (service-role supabase-js client + Buffer).
export const runtime = "nodejs";

// The active treatment catalog rarely changes, so cache it in-memory briefly to
// skip a Supabase round-trip on every inbound message (shaves latency off the
// hot path). A short TTL keeps edits in the CRM visible within the minute.
const TREATMENTS_TTL_MS = 60_000;
let treatmentsCache: { at: number; data: TreatmentLite[] } | null = null;

async function getActiveTreatments(
  supabase: ReturnType<typeof createAdminClient>,
): Promise<TreatmentLite[]> {
  if (treatmentsCache && Date.now() - treatmentsCache.at < TREATMENTS_TTL_MS) {
    return treatmentsCache.data;
  }
  const { data } = await supabase
    .from("treatments")
    .select(
      "id, slug, name_en, name_he, name_ar, description, duration_min, price_range, prep_instructions, contraindications, ideal_for",
    )
    .eq("active", true)
    .order("name_en", { ascending: true })
    .returns<TreatmentLite[]>();
  const list = data ?? [];
  if (data) treatmentsCache = { at: Date.now(), data: list };
  return list;
}

/**
 * Twilio WhatsApp inbound webhook (a stand-in for the future bot project).
 *
 * Twilio POSTs form-encoded fields (From, Body, ProfileName, MessageSid). We
 * persist client/conversation/message into the shared Supabase DB (service-role
 * client, since this route is unauthenticated), then reply with TwiML.
 *
 * First contact shows a language menu; the choice is saved to
 * clients.preferred_language. Replies come from the LLM (when OPENAI_API_KEY is
 * set) or localized rule-based fallbacks — always in the chosen language.
 */

// A handoff (human_active / handoff_pending) idle longer than this with no new
// activity hands control back to the bot, so an un-picked-up handoff can't trap
// the conversation and silently swallow later messages. Mirrors the cron's
// human_active auto-return window (reminders cron).
const HANDOFF_IDLE_RESET_MS = 60 * 60_000; // 1 hour

// Handoff request keywords across all three languages.
const HANDOFF_KEYWORDS = [
  "human",
  "agent",
  "representative",
  "real person",
  "staff",
  "נציג",
  "אנושי",
  "בנאדם",
  "موظف",
  "بشري",
  "إنسان",
  "شخص حقيقي",
];

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function twiml(message?: string): NextResponse {
  const xml = message
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`
    : `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`;
  return new NextResponse(xml, {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  });
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) params[k] = String(v);

  // Verify the request genuinely came from Twilio (HMAC over URL + params).
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (authToken) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    const host = request.headers.get("host") ?? "";
    const url = `${proto}://${host}${request.nextUrl.pathname}`;
    const valid = isValidTwilioSignature({
      signature: request.headers.get("x-twilio-signature"),
      url,
      params,
      authToken,
    });
    if (!valid) {
      const hasSignature = request.headers.has("x-twilio-signature");
      // A wrong signature is always rejected; a missing one is rejected in
      // production but allowed in dev so the local test harness still works.
      if (hasSignature || process.env.NODE_ENV === "production") {
        console.warn("[webhook] rejected: invalid/missing Twilio signature");
        return new NextResponse("Forbidden", { status: 403 });
      }
      console.warn("[webhook] no Twilio signature — allowed in dev for testing");
    }
  }

  const from = params.From ?? "";
  const profileName = params.ProfileName ?? "";
  const sid = params.MessageSid ?? "";
  const phone = from.replace(/^whatsapp:/, "").trim();
  if (!phone) return twiml();

  // Per-number rate limit (in-memory, pre-DB). A number already in cooldown is
  // dropped silently here — the cheapest possible path: no DB, no LLM (and no
  // media fetch/transcription). A fresh trip is handled after we have a convo.
  const rate = checkInbound(phone);
  if (rate.state === "cooldown") return twiml();

  // Message-size cap: truncate oversized bodies before they cost LLM tokens.
  let body = clampMessage((params.Body ?? "").trim()).text;
  // Inbound media: WhatsApp voice notes and photos arrive as MediaUrl0 + type.
  let image: { bytes: Uint8Array; mime: string } | undefined;
  const numMedia = Number(params.NumMedia ?? "0") || 0;
  const mediaUrl = numMedia > 0 ? (params.MediaUrl0 ?? "") : "";
  const mediaType = numMedia > 0 ? (params.MediaContentType0 ?? "") : "";

  if (mediaUrl && isAudioType(mediaType)) {
    // Voice note → transcribe (any language) and treat it as the message body.
    try {
      const { bytes, contentType } = await fetchTwilioMedia(mediaUrl);
      const text = await transcribeAudio(bytes, contentType);
      if (text) body = clampMessage(text).text;
    } catch (err) {
      console.error("[webhook] voice transcription failed:", err);
    }
  } else if (mediaUrl && isImageType(mediaType)) {
    // Photo → fetch bytes for the vision model; keep any caption as the body.
    try {
      const { bytes, contentType } = await fetchTwilioMedia(mediaUrl);
      image = { bytes, mime: contentType };
    } catch (err) {
      console.error("[webhook] image fetch failed:", err);
    }
  }

  // Detect language from the customer's actual words (caption / voice transcript)
  // BEFORE the "[photo]" placeholder is applied — otherwise an image with no
  // caption reads as Latin ("photo") and wrongly flips the bot to English.
  const textForLang = body;
  // Image with no caption → placeholder body for the LLM + the CRM transcript.
  if (image && !body) body = "[photo]";

  // Nothing usable (empty text and no photo) → acknowledge silently.
  if (!body && !image) return twiml();

  const supabase = createAdminClient();
  const now = new Date().toISOString();

  // 1. Find or create the client by phone (their saved language is only a
  //    fallback now — the reply language is detected per-message below).
  let clientId: string;
  let storedLang: Locale | null = null;
  const { data: existingClient } = await supabase
    .from("clients")
    .select("id, preferred_language")
    .eq("phone", phone)
    .maybeSingle();
  if (existingClient) {
    clientId = existingClient.id;
    storedLang = existingClient.preferred_language;
  } else {
    const { data: created, error } = await supabase
      .from("clients")
      .insert({ phone, name: profileName || null, status: "new" })
      .select("id")
      .single();
    if (error || !created) {
      console.error("[webhook] client insert failed:", error);
      return twiml();
    }
    clientId = created.id;
  }

  // 2. Find the open conversation, or open a new one.
  let conversation: { id: string; status: string; updated_at: string } | null = null;
  const { data: openConvo } = await supabase
    .from("conversations")
    .select("id, status, updated_at")
    .eq("client_id", clientId)
    .neq("status", "closed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (openConvo) {
    conversation = openConvo;
  } else {
    const { data: created, error } = await supabase
      .from("conversations")
      .insert({
        client_id: clientId,
        channel: "whatsapp",
        status: "bot_active",
        updated_at: now,
      })
      .select("id, status, updated_at")
      .single();
    if (error || !created) {
      console.error("[webhook] conversation insert failed:", error);
      return twiml();
    }
    conversation = created;
  }

  // Detect the language of THIS message so the bot mirrors whatever language
  // the customer writes in, and follows them if they switch mid-conversation.
  // Script-neutral messages (e.g. a tapped "17:00") keep the last known one.
  const lang: Locale = detectLanguage(textForLang, storedLang ?? "en");

  // 3. Record the inbound message, touch the client (and persist the detected
  //    language when it changed), and touch the conversation — in parallel.
  const clientUpdate: { last_contact_at: string; preferred_language?: Locale } = {
    last_contact_at: now,
  };
  if (lang !== storedLang) clientUpdate.preferred_language = lang;

  // Persist an inbound image to Storage so staff can see it in the dashboard
  // (Twilio media URLs require auth + expire, so we re-host a public copy).
  let mediaPublicUrl: string | null = null;
  if (image) {
    try {
      const ext = image.mime.includes("png") ? "png" : "jpg";
      const path = `${conversation.id}/${Date.now()}-${randomUUID()}.${ext}`;
      const up = await supabase.storage
        .from("wa-media")
        .upload(path, image.bytes, { contentType: image.mime });
      if (!up.error) {
        mediaPublicUrl = supabase.storage.from("wa-media").getPublicUrl(path)
          .data.publicUrl;
      } else {
        console.error("[webhook] image upload failed:", up.error.message);
      }
    } catch (err) {
      console.error("[webhook] image upload error:", err);
    }
  }

  const inboundRow: {
    conversation_id: string;
    role: "client";
    content: string;
    twilio_message_sid: string | null;
    media_url?: string;
  } = {
    conversation_id: conversation.id,
    role: "client",
    content: body,
    twilio_message_sid: sid || null,
  };
  // Only set media_url when there's an image, so text inserts never reference the
  // column (keeps the bot working even before the media_url migration is applied).
  if (mediaPublicUrl) inboundRow.media_url = mediaPublicUrl;

  await Promise.all([
    supabase.from("messages").insert(inboundRow),
    supabase.from("clients").update(clientUpdate).eq("id", clientId),
    supabase
      .from("conversations")
      .update({ updated_at: now })
      .eq("id", conversation.id),
  ]);

  // Helper: record a bot reply and answer Twilio.
  const reply = async (text: string) => {
    await Promise.all([
      supabase
        .from("messages")
        .insert({ conversation_id: conversation!.id, role: "bot", content: text }),
      supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversation!.id),
    ]);
    return twiml(text);
  };

  // 4. A human is handling (or about to handle) this conversation → the bot stays
  //    out of the way. BUT a handoff that's sat idle with no staff pickup must not
  //    trap the conversation forever: otherwise every later message — including a
  //    reminder's "Cancel" reply — is silently dropped. So if the handoff has been
  //    idle longer than the takeover window, hand control back to the bot and
  //    process this message normally. (conversation.updated_at still holds the
  //    PRIOR activity time here — the bump above only touched the DB row.)
  if (
    conversation.status === "human_active" ||
    conversation.status === "handoff_pending"
  ) {
    const idleMs = Date.now() - new Date(conversation.updated_at).getTime();
    if (idleMs <= HANDOFF_IDLE_RESET_MS) return twiml();
    await Promise.all([
      supabase
        .from("conversations")
        .update({ status: "bot_active", handoff_taken_by: null, updated_at: now })
        .eq("id", conversation.id),
      // Clear the unanswered handoff from the queue so it doesn't linger as a ghost.
      supabase
        .from("handoffs")
        .update({ status: "expired" })
        .eq("conversation_id", conversation.id)
        .eq("status", "pending"),
    ]);
    conversation.status = "bot_active";
  }

  // 4b. Rate limit just tripped for this number → apply the configured action
  //     (already-limited repeats were dropped silently before any DB work).
  //     Default: hand off to staff; the bot then stays quiet via the status
  //     check above for the rest of the cooldown.
  if (rate.state === "tripped") {
    console.warn(`[webhook] rate limit tripped (${rate.reason}) for ${phone}`);
    if (spamConfig.onLimit === "silent") return twiml();
    if (spamConfig.onLimit === "warn") return reply(BOT[lang].slowDown);
    await supabase.from("handoffs").insert({
      conversation_id: conversation.id,
      reason: `Possible spam — rate limit (${rate.reason})`,
      summary: body.slice(0, 280),
      priority: "normal",
      status: "pending",
    });
    await supabase
      .from("conversations")
      .update({ status: "handoff_pending", updated_at: now })
      .eq("id", conversation.id);
    return reply(BOT[lang].handoff);
  }

  // 5. Escalate to a human on request (works in any language / state).
  const lower = body.toLowerCase();
  if (HANDOFF_KEYWORDS.some((k) => lower.includes(k))) {
    await supabase.from("handoffs").insert({
      conversation_id: conversation.id,
      reason: "Customer asked to speak with a human",
      summary: body.slice(0, 280),
      priority: "normal",
      status: "pending",
    });
    await supabase
      .from("conversations")
      .update({ status: "handoff_pending", updated_at: now })
      .eq("id", conversation.id);
    return reply(BOT[lang].handoff);
  }

  // 6. Global circuit breaker — if the bot is over its hourly reply cap across
  //    all users, skip the (expensive) LLM entirely and tell the customer a
  //    team member will follow up. A cost backstop if traffic spikes/abuses.
  if (!globalReplyAllowed()) {
    console.warn("[webhook] global hourly reply cap reached — deferring to staff");
    return reply(BOT[lang].busy);
  }
  recordGlobalReply();

  // 7. Localized reply — LLM with full conversation context (or rule fallback).
  // Fetch the recent transcript and the (cached) treatment catalog in parallel.
  // History: most-recent 20 messages newest-first, then reversed back to
  // chronological order (oldest→newest, ending with the current message).
  const [hist, treatments] = await Promise.all([
    supabase
      .from("messages")
      .select("role, content, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: false })
      // Keep the context tight — fewer tokens per LLM call eases the OpenAI
      // per-minute rate limit during a fast multi-step booking.
      .limit(12)
      .returns<{ role: string; content: string; created_at: string }[]>()
      .then((r) => r.data),
    getActiveTreatments(supabase),
  ]);
  const messages: ModelMessage[] = (hist ?? [])
    .reverse()
    .map((m) => ({
      role: m.role === "client" ? "user" : "assistant",
      content: m.content,
    }));

  const result = await generateReply({
    lang,
    clientId,
    conversationId: conversation.id,
    phone,
    history: messages,
    latestBody: body,
    treatments,
    whatsappName: profileName,
    image,
  });

  if (result.interactiveSent) {
    // The time-slot list was already sent via the API; log it for the CRM
    // transcript and answer Twilio with an empty response.
    await Promise.all([
      supabase.from("messages").insert({
        conversation_id: conversation.id,
        role: "bot",
        content: result.reply,
      }),
      supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversation.id),
    ]);
    return twiml();
  }

  return reply(result.reply);
}
