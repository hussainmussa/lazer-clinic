// One-off: repair/bootstrap admin for an EXISTING Supabase Auth user.
//   node scripts/fix-admin.mjs <email> [password]
// Finds the auth user by email, resets its password, and upserts an `admin`
// staff row so the app's login (which requires both) succeeds.
import { readFileSync } from "node:fs";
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

const admin = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const email = process.argv[2];
const password =
  process.argv[3] ||
  Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");

// Find the existing auth user (paginate defensively).
let user = null;
for (let page = 1; page <= 20 && !user; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) {
    console.error("listUsers failed:", error.message);
    process.exit(1);
  }
  user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (data.users.length < 1000) break;
}
if (!user) {
  console.error("No auth user found for", email);
  process.exit(1);
}

// Reset password + confirm email.
const { error: updErr } = await admin.auth.admin.updateUserById(user.id, {
  password,
  email_confirm: true,
});
if (updErr) {
  console.error("password reset failed:", updErr.message);
  process.exit(1);
}

// Upsert the staff row (id == auth user id).
const { error: staffErr } = await admin
  .from("staff")
  .upsert(
    {
      id: user.id,
      full_name: user.user_metadata?.full_name || "Admin",
      role: "admin",
      preferred_language: "en",
      active: true,
    },
    { onConflict: "id" },
  );
if (staffErr) {
  console.error("staff upsert failed:", staffErr.message);
  process.exit(1);
}

console.log("\n✅ Admin ready — log in at http://localhost:3000/login\n");
console.log("   Email:    " + email);
console.log("   Password: " + password + "\n");
