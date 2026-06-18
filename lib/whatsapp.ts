/**
 * Minimal Twilio WhatsApp sender. Server-only. Used to deliver staff replies
 * (and, later, bot-initiated messages) out to a customer's WhatsApp.
 *
 * Requires (all server-only — do NOT prefix with NEXT_PUBLIC):
 *   TWILIO_ACCOUNT_SID
 *   TWILIO_AUTH_TOKEN
 *   TWILIO_WHATSAPP_NUMBER   e.g. "whatsapp:+14155238886" (the sandbox number)
 *
 * If those aren't set, sending is a no-op that just logs — so the CRM keeps
 * working without WhatsApp configured (e.g. inbound-only sandbox testing).
 */
const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const FROM = process.env.TWILIO_WHATSAPP_NUMBER;

export function whatsappConfigured(): boolean {
  return Boolean(ACCOUNT_SID && AUTH_TOKEN && FROM);
}

export async function sendWhatsAppMessage(
  toPhone: string,
  body: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!whatsappConfigured()) {
    console.log(`[whatsapp] not configured — would send to ${toPhone}: ${body}`);
    return { ok: false, error: "not_configured" };
  }

  const to = toPhone.startsWith("whatsapp:") ? toPhone : `whatsapp:${toPhone}`;
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ From: FROM!, To: to, Body: body }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    console.error("[whatsapp] send failed:", res.status, text);
    return { ok: false, error: `twilio_${res.status}` };
  }
  return { ok: true };
}

/**
 * Sends an approved WhatsApp **template** (Content API) by SID, with optional
 * `{{1}}`, `{{2}}` … variables. Templates are the ONLY way to message a customer
 * outside the 24-hour service window (e.g. a rebook nudge weeks later), so
 * proactive/automated outreach must use this rather than sendWhatsAppMessage.
 */
export async function sendWhatsAppTemplate(
  toPhone: string,
  contentSid: string,
  variables?: Record<string, string>,
): Promise<{ ok: boolean; error?: string }> {
  if (!whatsappConfigured() || !contentSid) {
    console.log(
      `[whatsapp] template not configured — would send ${contentSid} to ${toPhone}`,
    );
    return { ok: false, error: "not_configured" };
  }

  const to = toPhone.startsWith("whatsapp:") ? toPhone : `whatsapp:${toPhone}`;
  const params = new URLSearchParams({ From: FROM!, To: to, ContentSid: contentSid });
  if (variables) params.set("ContentVariables", JSON.stringify(variables));

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    },
  );

  if (!res.ok) {
    const text = await res.text();
    console.error("[whatsapp] template send failed:", res.status, text);
    return { ok: false, error: `twilio_${res.status}` };
  }
  return { ok: true };
}

/** True when we can send the interactive (quick-reply) language menu. */
export function interactiveMenuConfigured(): boolean {
  return whatsappConfigured() && Boolean(process.env.WHATSAPP_LANG_CONTENT_SID);
}

/**
 * Sends the tappable language-selection quick-reply template (3 buttons:
 * English / עברית / العربية) via the Messages API + a Content Template SID.
 * Interactive messages can't be sent as TwiML, so this is a separate API call.
 */
export async function sendLanguageMenu(
  toPhone: string,
): Promise<{ ok: boolean; error?: string }> {
  const contentSid = process.env.WHATSAPP_LANG_CONTENT_SID;
  if (!interactiveMenuConfigured() || !contentSid) {
    return { ok: false, error: "not_configured" };
  }

  const to = toPhone.startsWith("whatsapp:") ? toPhone : `whatsapp:${toPhone}`;
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ From: FROM!, To: to, ContentSid: contentSid }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    console.error("[whatsapp] menu send failed:", res.status, text);
    return { ok: false, error: `twilio_${res.status}` };
  }
  return { ok: true };
}

/** True when we can send the interactive time-slot list. */
export function timeSlotsConfigured(): boolean {
  return whatsappConfigured() && Boolean(process.env.WHATSAPP_TIMESLOTS_CONTENT_SID);
}

/**
 * Sends the tappable time-slot list (09:00–17:00). `prompt` becomes the list's
 * body (variable {{1}}), so the bot can pass a localized sentence.
 */
export async function sendTimeSlots(
  toPhone: string,
  prompt: string,
): Promise<{ ok: boolean; error?: string }> {
  const contentSid = process.env.WHATSAPP_TIMESLOTS_CONTENT_SID;
  if (!timeSlotsConfigured() || !contentSid) {
    return { ok: false, error: "not_configured" };
  }

  const to = toPhone.startsWith("whatsapp:") ? toPhone : `whatsapp:${toPhone}`;
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        From: FROM!,
        To: to,
        ContentSid: contentSid,
        ContentVariables: JSON.stringify({ 1: prompt }),
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    console.error("[whatsapp] time slots send failed:", res.status, text);
    return { ok: false, error: `twilio_${res.status}` };
  }
  return { ok: true };
}
