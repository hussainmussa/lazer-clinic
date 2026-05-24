"use server";

import { createClient } from "@/lib/supabase/server";

export async function changePassword(
  newPassword: string,
): Promise<{ error?: string }> {
  if (newPassword.length < 8) return { error: "too_short" };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: error.message };
  return {};
}
