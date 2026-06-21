import "server-only";

export interface FieldTriple {
  en: string;
  he: string;
  ar: string;
}

const LANG_NAME = { en: "English", he: "Hebrew", ar: "Arabic" } as const;

/**
 * Translate a single block of free text into the target language (auto-detecting
 * the source). Used to show dynamic content — e.g. an appointment's intake notes
 * written by the bot in English — in the staff member's chosen UI language.
 * Returns the text unchanged if there's no API key or on any error.
 */
export async function translateText(
  text: string,
  target: "en" | "he" | "ar",
): Promise<string> {
  if (!text || !text.trim()) return text ?? "";
  const key = process.env.OPENAI_API_KEY;
  if (!key) return text;
  const model = process.env.OPENAI_MODEL ?? "gpt-4.1";
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              `Translate the user's text into ${LANG_NAME[target]}. Keep names, ` +
              `phone numbers, dates and any medical terms accurate. If it is already ` +
              `in ${LANG_NAME[target]}, return it unchanged. Reply with ONLY the ` +
              `translation — no quotes, no preamble.`,
          },
          { role: "user", content: text },
        ],
      }),
    });
    if (!res.ok) return text;
    const data = await res.json();
    return (data.choices?.[0]?.message?.content ?? text).trim() || text;
  } catch {
    return text;
  }
}

/**
 * Translate treatment text fields — each written by an admin in ANY language —
 * into all three languages (English base + Hebrew + Arabic). The model
 * auto-detects each field's source language. Returns one {en,he,ar} triple per
 * provided non-empty field.
 *
 * Translation must never block a save: with no OPENAI_API_KEY or on any API
 * error, the source text is copied into all three languages (so the admin's
 * input is preserved and the UI falls back gracefully).
 */
export async function translateTreatmentFields(
  fields: Record<string, string>,
): Promise<Record<string, FieldTriple>> {
  const entries = Object.entries(fields).filter(([, v]) => v && v.trim());
  const out: Record<string, FieldTriple> = {};
  if (entries.length === 0) return out;

  const key = process.env.OPENAI_API_KEY;
  const copy = () => {
    for (const [f, v] of entries) out[f] = { en: v, he: v, ar: v };
    return out;
  };
  if (!key) return copy();

  const model = process.env.OPENAI_MODEL ?? "gpt-4.1";
  const sys =
    "You translate aesthetics & laser clinic treatment text into three languages. " +
    "Each input field is written in ONE language (English, Hebrew, or Arabic) — auto-detect it. " +
    "Return that field's content in ALL three: English, Modern Hebrew, and clear natural Modern Standard Arabic. " +
    "Keep device/brand names in Latin script (e.g. Fotona, Nd:YAG, Er:YAG, Venus Versa, IPL, RF, Gentlo, DEKA Onda, DEKA Schwarzy, HydraFacial, NightLase, StarWalker). " +
    "Preserve medical accuracy exactly — especially contraindications; never add, drop, or soften an item. " +
    "Keep a warm, clear, client-friendly tone. Return ONLY JSON.";
  const user =
    'For each field below, return {"en":..,"he":..,"ar":..}. ' +
    'Respond as JSON shaped { "<fieldName>": {"en":..,"he":..,"ar":..}, ... }.\n\n' +
    JSON.stringify(Object.fromEntries(entries), null, 2);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: sys },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) return copy();
    const data = await res.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
    for (const [f, v] of entries) {
      const t = parsed[f] ?? {};
      out[f] = {
        en: (t.en || v).trim(),
        he: (t.he || v).trim(),
        ar: (t.ar || v).trim(),
      };
    }
    return out;
  } catch {
    return copy();
  }
}
