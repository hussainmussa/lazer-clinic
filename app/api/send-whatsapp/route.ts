import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

export const runtime = "nodejs";

/**
 * Outbound send endpoint for server-to-server callers (e.g. the bot project).
 * Accepts { conversation_id, content }, resolves the client's phone, and sends
 * via Twilio. Closed by default: requires the `x-bot-secret` header to match
 * BOT_API_SECRET. If BOT_API_SECRET is unset, the endpoint is disabled (401).
 *
 * The CRM's own staff replies do NOT use this route — they call
 * sendWhatsAppMessage() in-process (see conversations/[id]/actions.ts).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.BOT_API_SECRET;
  if (!secret || request.headers.get("x-bot-secret") !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let payload: { conversation_id?: string; content?: string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const { conversation_id, content } = payload;
  if (!conversation_id || !content) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("conversations")
    .select("clients(phone)")
    .eq("id", conversation_id)
    .single<{ clients: { phone: string } | null }>();

  const phone = data?.clients?.phone;
  if (!phone) return NextResponse.json({ error: "no_phone" }, { status: 404 });

  const result = await sendWhatsAppMessage(phone, content);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
