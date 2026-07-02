// One-off: create the FIRST admin staff account (Supabase has no signup flow;
// the in-app invite requires an existing admin, hence this bootstrap).
//
//   node scripts/seed-admin.mjs <email> [password]
//
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
// Mirrors app/(app)/staff/actions.ts → inviteStaff: create the Auth user, then
// insert the matching `staff` row. Rolls back the auth user if the insert fails.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Minimal .env.local loader (KEY=value lines).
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
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/seed-admin.mjs <email> [password]");
  process.exit(1);
}
// Generate a readable, strong password if none provided.
const password =
  process.argv[3] ||
  Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: created, error: createError } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { full_name: "Admin" },
});
if (createError || !created.user) {
  console.error("createUser failed:", createError?.message ?? "unknown");
  process.exit(1);
}

const { error: insertError } = await admin.from("staff").insert({
  id: created.user.id,
  full_name: "Admin",
  role: "admin",
  preferred_language: "en",
  active: true,
});
if (insertError) {
  await admin.auth.admin.deleteUser(created.user.id);
  console.error("staff insert failed (auth user rolled back):", insertError.message);
  process.exit(1);
}

console.log("\n✅ Admin account created — log in at http://localhost:3000/login\n");
console.log("   Email:    " + email);
console.log("   Password: " + password + "\n");
