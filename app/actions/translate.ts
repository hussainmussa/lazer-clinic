"use server";

import { translateText } from "@/lib/translate";
import type { Locale } from "@/types/database";

/**
 * Translate a block of free text (e.g. an appointment's bot-written intake
 * notes) into the staff member's UI language for display. Server-side so the
 * OpenAI key stays off the client.
 */
export async function translateNote(
  text: string,
  locale: Locale,
): Promise<string> {
  return translateText(text, locale);
}
