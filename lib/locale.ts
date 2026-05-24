"use server";

import { cookies } from "next/headers";
import { defaultLocale, isLocale } from "@/i18n/config";
import type { Locale } from "@/types/database";

const COOKIE_NAME = "NEXT_LOCALE";
const ONE_YEAR = 60 * 60 * 24 * 365;

/** The active UI locale, read from the cookie set on login / language switch. */
export async function getUserLocale(): Promise<Locale> {
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  return isLocale(value) ? value : defaultLocale;
}

/** Persists the locale to a cookie so it survives reloads and SSR. */
export async function setLocaleCookie(locale: Locale): Promise<void> {
  (await cookies()).set(COOKIE_NAME, locale, {
    maxAge: ONE_YEAR,
    sameSite: "lax",
    path: "/",
  });
}
