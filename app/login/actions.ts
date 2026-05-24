"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { setLocaleCookie } from "@/lib/locale";

export type LoginError = "invalid" | "notStaff" | "inactive" | "generic";
export interface LoginState {
  error?: LoginError;
}

/**
 * Email + password sign-in. After authenticating we look up the staff row:
 * unknown users and deactivated accounts are signed back out with an error
 * (no signup flow — admins create staff). On success we mirror the user's
 * saved language into the locale cookie and head to the dashboard.
 */
export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "invalid" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: "invalid" };
  }

  const { data: staff } = await supabase
    .from("staff")
    .select("active, preferred_language")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!staff) {
    await supabase.auth.signOut();
    return { error: "notStaff" };
  }
  if (!staff.active) {
    await supabase.auth.signOut();
    return { error: "inactive" };
  }

  await setLocaleCookie(staff.preferred_language);
  redirect("/");
}
