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
  let email = String(formData.get("email") ?? "").trim();
  let password = String(formData.get("password") ?? "");

  // Dev-only shortcut: in development, typing "1" / "1" signs in as the user in
  // DEV_LOGIN_EMAIL / DEV_LOGIN_PASSWORD (set in .env.local, never committed).
  // Inert in production (NODE_ENV) and a no-op when the env vars are unset — so
  // no credentials live in source.
  const devEmail = process.env.DEV_LOGIN_EMAIL;
  const devPassword = process.env.DEV_LOGIN_PASSWORD;
  if (
    process.env.NODE_ENV === "development" &&
    devEmail &&
    devPassword &&
    email === "1" &&
    password === "1"
  ) {
    email = devEmail;
    password = devPassword;
  }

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
