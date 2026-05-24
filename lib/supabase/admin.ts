import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Service-role Supabase client. This BYPASSES Row-Level Security, so it must be
 * used ONLY inside server-side code ("use server" actions / route handlers) and
 * NEVER imported into a Client Component. Used for privileged operations the
 * anon/session client can't do — e.g. creating a staff member's auth user.
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY (server-only, do NOT prefix with
 * NEXT_PUBLIC) alongside the existing NEXT_PUBLIC_SUPABASE_URL.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
