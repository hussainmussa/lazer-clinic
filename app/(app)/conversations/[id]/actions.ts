"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

export interface SendResult {
  error?: string;
  /** True when this send pulled the conversation away from the bot. */
  tookOver?: boolean;
}

/**
 * Posts a staff message into a conversation. If the bot was still driving the
 * conversation (or it was closed), this also "takes over": the conversation
 * flips to human_active, is assigned to the sender, and any pending handoff is
 * marked taken. The bot project watches these rows and stops auto-replying.
 */
export async function sendStaffMessage(
  conversationId: string,
  content: string,
): Promise<SendResult> {
  const trimmed = content.trim();
  if (!trimmed) return { error: "empty" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "unauthenticated" };

  const { data: convo } = await supabase
    .from("conversations")
    .select("status, clients(phone)")
    .eq("id", conversationId)
    .single<{ status: string; clients: { phone: string } | null }>();

  if (!convo) return { error: "not_found" };

  const tookOver = convo.status !== "human_active";
  const now = new Date().toISOString();

  const { error: insertError } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    role: "staff",
    content: trimmed,
    staff_id: user.id,
  });
  if (insertError) return { error: insertError.message };

  const { error: convoError } = await supabase
    .from("conversations")
    .update({
      status: "human_active",
      handoff_taken_by: user.id,
      updated_at: now,
    })
    .eq("id", conversationId);
  if (convoError) return { error: convoError.message };

  if (tookOver) {
    await supabase
      .from("handoffs")
      .update({ status: "taken", assigned_to: user.id, taken_at: now })
      .eq("conversation_id", conversationId)
      .eq("status", "pending");
  }

  // Deliver the reply out to the customer's WhatsApp. No-op (logs only) if
  // Twilio isn't configured, so the CRM keeps working without it.
  const phone = convo.clients?.phone;
  if (phone) await sendWhatsAppMessage(phone, trimmed);

  revalidatePath(`/conversations/${conversationId}`);
  return { tookOver };
}

/** Hands the conversation back to the bot and resolves any open handoff. */
export async function returnConversationToBot(
  conversationId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("conversations")
    .update({ status: "bot_active", handoff_taken_by: null, updated_at: now })
    .eq("id", conversationId);
  if (error) return { error: error.message };

  await supabase
    .from("handoffs")
    .update({ status: "resolved", resolved_at: now })
    .eq("conversation_id", conversationId)
    .in("status", ["pending", "taken"]);

  revalidatePath(`/conversations/${conversationId}`);
  return {};
}
