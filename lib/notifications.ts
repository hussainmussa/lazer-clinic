import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getOrCreateConversation } from "@/lib/conversation";

/** Every kind of business-initiated message we log. */
export type NotificationType =
  | "reminder_48h"
  | "reminder_24h"
  | "reminder_2h"
  | "postcare"
  | "wellbeing"
  | "rebook"
  | "manual";

/**
 * Record an outbound notification attempt (sent or failed). Best-effort: a
 * logging failure must never break the actual send, so errors are swallowed.
 * Requires a service-role client (RLS is on with no policies).
 */
export async function logNotification(
  admin: SupabaseClient<Database>,
  row: {
    appointment_id?: string | null;
    client_id?: string | null;
    type: NotificationType;
    status: "sent" | "failed";
    error?: string | null;
    /**
     * The exact text that was sent. When provided AND the send succeeded, it's
     * also mirrored into the client's conversation thread (as a bot message) so
     * staff can see what went out — and the notification links to that message.
     */
    content?: string | null;
  },
): Promise<void> {
  try {
    // Mirror successful proactive sends into the conversation so they're visible
    // in /conversations and deep-linkable from /notifications. Best-effort.
    let messageId: string | null = null;
    let conversationId: string | null = null;
    if (row.status === "sent" && row.content && row.client_id) {
      conversationId = await getOrCreateConversation(admin, row.client_id);
      if (conversationId) {
        const { data: msg } = await admin
          .from("messages")
          .insert({
            conversation_id: conversationId,
            role: "bot",
            content: row.content,
          })
          .select("id")
          .single();
        messageId = msg?.id ?? null;
      }
    }

    await admin.from("notifications").insert({
      appointment_id: row.appointment_id ?? null,
      client_id: row.client_id ?? null,
      type: row.type,
      status: row.status,
      error: row.error ?? null,
      message_id: messageId,
      conversation_id: conversationId,
    });
  } catch (e) {
    console.error("[notifications] log failed:", e);
  }
}
