// Set time-clock secrets: a worker's kiosk PIN, or the global manager password.
//
//   node scripts/set-timeclock-secrets.mjs pin "<staff name or id>" <4-6 digit PIN>
//   node scripts/set-timeclock-secrets.mjs manager <password>
//   node scripts/set-timeclock-secrets.mjs list          # show staff + who has a PIN
//
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
import { readFileSync } from "node:fs";
import { scryptSync, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing Supabase env vars in .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

function hashSecret(secret) {
  const salt = randomBytes(16);
  const hash = scryptSync(secret, salt, 32);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

const [cmd, a, b] = process.argv.slice(2);

if (cmd === "list") {
  const { data } = await db
    .from("staff")
    .select("id, full_name, pin_hash, active")
    .order("full_name");
  for (const s of data ?? []) {
    console.log(
      `${s.active ? "●" : "○"} ${s.full_name.padEnd(24)} PIN:${s.pin_hash ? "set" : "—"}  ${s.id}`,
    );
  }
  process.exit(0);
}

if (cmd === "manager") {
  if (!a) {
    console.error("Usage: ... manager <password>");
    process.exit(1);
  }
  const { error } = await db
    .from("time_clock_config")
    .update({ manager_pw_hash: hashSecret(a), updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) {
    console.error("Failed:", error.message);
    process.exit(1);
  }
  console.log("✅ Manager password set.");
  process.exit(0);
}

if (cmd === "pin") {
  if (!a || !b) {
    console.error('Usage: ... pin "<staff name or id>" <4-6 digit PIN>');
    process.exit(1);
  }
  if (!/^\d{4,6}$/.test(b)) {
    console.error("PIN must be 4–6 digits.");
    process.exit(1);
  }
  // Resolve staff by id, else case-insensitive name match.
  let { data: staff } = await db
    .from("staff")
    .select("id, full_name")
    .eq("id", a)
    .maybeSingle();
  if (!staff) {
    const { data: matches } = await db
      .from("staff")
      .select("id, full_name")
      .ilike("full_name", `%${a}%`);
    if (!matches?.length) {
      console.error(`No staff matching "${a}".`);
      process.exit(1);
    }
    if (matches.length > 1) {
      console.error("Multiple matches — be more specific or use the id:");
      matches.forEach((m) => console.error(`  ${m.full_name}  ${m.id}`));
      process.exit(1);
    }
    staff = matches[0];
  }
  const { error } = await db
    .from("staff")
    .update({ pin_hash: hashSecret(b) })
    .eq("id", staff.id);
  if (error) {
    console.error("Failed:", error.message);
    process.exit(1);
  }
  console.log(`✅ PIN set for ${staff.full_name}.`);
  process.exit(0);
}

console.error(
  'Usage:\n  ... pin "<name or id>" <PIN>\n  ... manager <password>\n  ... list',
);
process.exit(1);
