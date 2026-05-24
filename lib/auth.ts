import { createClient } from "@/lib/supabase/server";
import type { Staff } from "@/types/database";

/**
 * Returns the staff row for the currently authenticated user, or null if there
 * is no session or no matching staff row. The row may be inactive — callers are
 * responsible for checking `.active` and reacting (the (app) layout signs out
 * inactive users). RLS lets a user read only their own staff row.
 */
export async function getSessionStaff(): Promise<Staff | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("staff")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return data ?? null;
}
