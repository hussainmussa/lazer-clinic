import { NextResponse, type NextRequest } from "next/server";
import type { ModelMessage } from "ai";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BOT,
  LANGUAGE_MENU,
  generateReply,
  parseLanguageChoice,
  type TreatmentLite,
} from "@/lib/bot-reply";
import { interactiveMenuConfigured, sendLanguageMenu } from "@/lib/whatsapp";
import { isValidTwilioSignature } from "@/lib/twilio-signature";
import type { Locale } from "@/types/database";

// Needs the Node runtime (service-role supabase-js client + Buffer).
export const runtime = "nodejs";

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
  const body = (params.Body ?? "").trim();
  const profileName = params.ProfileName ?? "";
  const sid = params.MessageSid ?? "";
  // When the user taps a quick-reply button, Twilio sends its payload here.
  const buttonPayload = params.ButtonPayload ?? "";
  const phone = from.replace(/^whatsapp:/, "").trim();

  if (!phone || !body) return twiml();

  const supabase = createAdminClient();
  const now = new Date().toISOString();

  // 1. Find or create the client by phone (carrying their saved language).
  let clientId: string;
  let lang: Locale | null = null;
  const { data: existingClient } = await supabase
    .from("clients")
    .select("id, preferred_language")
    .eq("phone", phone)
    .maybeSingle();
  if (existingClient) {
    clientId = existingClient.id;
    lang = existingClient.preferred_language;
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
  let conversation: { id: string; status: string } | null = null;
  const { data: openConvo } = await supabase
    .from("conversations")
    .select("id, status")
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
      .select("id, status")
      .single();
    if (error || !created) {
      console.error("[webhook] conversation insert failed:", error);
      return twiml();
    }
    conversation = created;
  }

  // 3. Record the inbound message + touch the client/conversation.
  await supabase.from("messages").insert({
    conversation_id: conversation.id,
    role: "client",
    content: body,
    twilio_message_sid: sid || null,
  });
  await supabase
    .from("clients")
    .update({ last_contact_at: now })
    .eq("id", clientId);
  await supabase
    .from("conversations")
    .update({ updated_at: now })
    .eq("id", conversation.id);

  // Helper: record a bot reply and answer Twilio.
  const reply = async (text: string) => {
    await supabase
      .from("messages")
      .insert({ conversation_id: conversation!.id, role: "bot", content: text });
    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversation!.id);
    return twiml(text);
  };

  // 4. If a human already owns this conversation, stay silent.
  if (
    conversation.status === "human_active" ||
    conversation.status === "handoff_pending"
  ) {
    return twiml();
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
    return reply(BOT[lang ?? "en"].handoff);
  }

  // 6. Language selection: no language saved yet → menu, or accept a choice.
  //    A tapped button arrives as ButtonPayload ("en"/"he"/"ar"); a typed
  //    reply ("1"/"english"/native name) is parsed from the body.
  if (!lang) {
    const choice = parseLanguageChoice(buttonPayload || body);
    if (choice) {
      await supabase
        .from("clients")
        .update({ preferred_language: choice })
        .eq("id", clientId);
      return reply(`${BOT[choice].langSet}\n\n${BOT[choice].welcome}`);
    }
    // Show the menu: tappable buttons if configured, else numbered text.
    if (interactiveMenuConfigured()) {
      const sent = await sendLanguageMenu(phone);
      if (sent.ok) {
        // Record the menu for the CRM transcript; it was delivered via the API.
        await supabase.from("messages").insert({
          conversation_id: conversation.id,
          role: "bot",
          content: LANGUAGE_MENU,
        });
        await supabase
          .from("conversations")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", conversation.id);
        return twiml();
      }
      // Interactive send failed (e.g. sandbox limitation) → fall back to text.
    }
    return reply(LANGUAGE_MENU);
  }

  // 7. Localized reply — LLM with full conversation context (or rule fallback).
  // Most-recent 20 messages, newest-first from the DB, then reversed back to
  // chronological order (oldest→newest, ending with the current message).
  const { data: hist } = await supabase
    .from("messages")
    .select("role, content, created_at")
    .eq("conversation_id", conversation.id)
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<{ role: string; content: string; created_at: string }[]>();
  const messages: ModelMessage[] = (hist ?? [])
    .reverse()
    .map((m) => ({
      role: m.role === "client" ? "user" : "assistant",
      content: m.content,
    }));

  const { data: treatments } = await supabase
    .from("treatments")
    .select(
      "id, slug, name_en, name_he, name_ar, description, duration_min, price_range, prep_instructions, contraindications",
    )
    .eq("active", true)
    .order("name_en", { ascending: true })
    .returns<TreatmentLite[]>();

  const result = await generateReply({
    lang,
    clientId,
    conversationId: conversation.id,
    phone,
    history: messages,
    latestBody: body,
    treatments: treatments ?? [],
  });

  if (result.interactiveSent) {
    // The time-slot list was already sent via the API; log it for the CRM
    // transcript and answer Twilio with an empty response.
    await supabase.from("messages").insert({
      conversation_id: conversation.id,
      role: "bot",
      content: result.reply,
    });
    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversation.id);
    return twiml();
  }

  return reply(result.reply);
}
