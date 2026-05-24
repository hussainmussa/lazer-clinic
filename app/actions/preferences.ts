"use server";

import { createClient } from "@/lib/supabase/server";
import { setLocaleCookie } from "@/lib/locale";
import { isLocale } from "@/i18n/config";
import type { Locale } from "@/types/database";

/**
 * Switches the active UI locale. Always writes the cookie (so it works on the
 * login page too) and, when signed in, persists it to staff.preferred_language.
 */
export async function changeLocale(locale: Locale): Promise<void> {
  if (!isLocale(locale)) return;

  await setLocaleCookie(locale);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await supabase
      .from("staff")
      .update({ preferred_language: locale })
      .eq("id", user.id);
  }
}
