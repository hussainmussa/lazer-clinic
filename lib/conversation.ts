import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Returns the client's most recent non-closed conversation, creating a fresh
 * bot_active one if they have none. Mirrors the webhook's get-or-create so that
 * proactive sends (reminders / check-ups) attach to the SAME thread staff see in
 * /conversations. Returns null only if creation fails. Service-role client only
 * (RLS is on with no policies).
 */
export async function getOrCreateConversation(
  admin: SupabaseClient<Database>,
  clientId: string,
): Promise<string | null> {
  const { data: open } = await admin
    .from("conversations")
    .select("id")
    .eq("client_id", clientId)
    .neq("status", "closed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (open) return open.id;

  const { data: created, error } = await admin
    .from("conversations")
    .insert({
      client_id: clientId,
      channel: "whatsapp",
      status: "bot_active",
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !created) {
    console.error("[conversation] get-or-create failed:", error?.message);
    return null;
  }
  return created.id;
}
