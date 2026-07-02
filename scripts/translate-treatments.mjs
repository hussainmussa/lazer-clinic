// One-off: auto-translate treatment info fields (description, ideal_for,
// contraindications, prep_instructions) from English into Hebrew + Arabic and
// write them into the phase-5 *_he / *_ar columns.
//
//   node scripts/translate-treatments.mjs            # translate empty ones only
//   node scripts/translate-treatments.mjs --force    # re-translate everything
//
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY in
// .env.local. Run AFTER scripts/phase5-treatment-i18n.sql is applied.
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n").filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);
const BASE = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const SRV = env.SUPABASE_SERVICE_ROLE_KEY;
const OPENAI = env.OPENAI_API_KEY;
const MODEL = env.OPENAI_MODEL ?? "gpt-4.1";
const FORCE = process.argv.includes("--force");
if (!BASE || !SRV || !OPENAI) { console.error("Missing env (SUPABASE / OPENAI)"); process.exit(1); }

const FIELDS = ["description", "ideal_for", "contraindications", "prep_instructions"];

const sb = (path, init = {}) =>
  fetch(`${BASE}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SRV, Authorization: `Bearer ${SRV}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });

async function translate(tr) {
  // Only send the non-empty English fields.
  const src = {};
  for (const f of FIELDS) if (tr[f] && String(tr[f]).trim()) src[f] = tr[f];
  if (Object.keys(src).length === 0) return {};

  const sys =
    "You are a professional translator for an aesthetics & laser clinic (Silky Touch by Haia Dabbah). " +
    "Translate the given English treatment fields into Modern Hebrew and clear, natural Modern Standard Arabic. " +
    "Rules: keep device and brand names in Latin script (e.g. Fotona, Nd:YAG, Er:YAG, Venus Versa, IPL, RF, Gentlo, DEKA Onda, DEKA Schwarzy, HydraFacial, NightLase, StarWalker). " +
    "Preserve medical accuracy exactly — especially contraindications; do not add, drop, or soften any item. " +
    "Keep a warm, clear, client-friendly tone. Return ONLY JSON.";
  const user =
    `Treatment: ${tr.name_en}\n\n` +
    `Translate each field below. Return a JSON object with keys ${FIELDS.flatMap((f) => [`${f}_he`, `${f}_ar`]).join(", ")} ` +
    `(only for the fields provided; omit keys for fields not given).\n\n` +
    JSON.stringify(src, null, 2);

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: sys }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return JSON.parse(json.choices[0].message.content);
}

const sel = FIELDS.concat(FIELDS.flatMap((f) => [`${f}_he`, `${f}_ar`]));
const r = await sb(`treatments?select=id,name_en,${sel.join(",")}&order=name_en`);
if (!r.ok) { console.error("fetch treatments failed:", r.status, await r.text()); process.exit(1); }
const treatments = await r.json();
console.log(`Found ${treatments.length} treatments. Model: ${MODEL}. Force: ${FORCE}\n`);

let done = 0, skipped = 0, failed = 0;
for (const tr of treatments) {
  const needs = FORCE || FIELDS.some((f) => tr[f]?.trim() && (!tr[`${f}_he`] || !tr[`${f}_ar`]));
  if (!needs) { skipped++; console.log(`· skip   ${tr.name_en}`); continue; }
  try {
    const out = await translate(tr);
    const patch = {};
    for (const f of FIELDS) {
      patch[`${f}_he`] = out[`${f}_he`]?.trim() || null;
      patch[`${f}_ar`] = out[`${f}_ar`]?.trim() || null;
    }
    const up = await sb(`treatments?id=eq.${tr.id}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch),
    });
    if (!up.ok) throw new Error(`patch ${up.status}: ${(await up.text()).slice(0, 150)}`);
    done++; console.log(`✓ done   ${tr.name_en}`);
  } catch (e) {
    failed++; console.log(`✗ FAIL   ${tr.name_en} — ${e.message}`);
  }
}
console.log(`\nTranslated ${done}, skipped ${skipped}, failed ${failed}.`);
