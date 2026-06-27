import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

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
  },
): Promise<void> {
  try {
    await admin.from("notifications").insert({
      appointment_id: row.appointment_id ?? null,
      client_id: row.client_id ?? null,
      type: row.type,
      status: row.status,
      error: row.error ?? null,
    });
  } catch (e) {
    console.error("[notifications] log failed:", e);
  }
}
