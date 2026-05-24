// Reset a WhatsApp contact for testing: deletes the client and all their
// conversations, messages, handoffs and appointments — so the next message
// they send starts fresh (language menu again).
//
// Usage:  node scripts/reset-contact.mjs +972528660810
// Reads Supabase credentials from .env.local (no secrets on the command line).
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const SR = env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1";
const phone = process.argv[2];

if (!phone) {
  console.error("Usage: node scripts/reset-contact.mjs <phone>  e.g. +972528660810");
  process.exit(1);
}
if (!SR || !env.NEXT_PUBLIC_SUPABASE_URL) {
  console.error("Missing SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_URL in .env.local");
  process.exit(1);
}

const H = { apikey: SR, Authorization: "Bearer " + SR, "Content-Type": "application/json" };
const g = (p) => fetch(BASE + p, { headers: H }).then((r) => r.json());
const del = (p) => fetch(BASE + p, { method: "DELETE", headers: H }).then((r) => r.status);

const clients = await g(`/clients?phone=eq.${encodeURIComponent(phone)}&select=id,name`);
if (!clients.length) {
  console.log(`No contact found for ${phone} — already a clean slate.`);
  process.exit(0);
}

for (const c of clients) {
  const convs = await g(`/conversations?client_id=eq.${c.id}&select=id`);
  for (const v of convs) {
    await del(`/messages?conversation_id=eq.${v.id}`);
    await del(`/handoffs?conversation_id=eq.${v.id}`);
  }
  await del(`/appointments?client_id=eq.${c.id}`);
  await del(`/conversations?client_id=eq.${c.id}`);
  await del(`/clients?id=eq.${c.id}`);
  console.log(`Reset contact: ${c.name ?? "(no name)"} (${phone})`);
}
console.log("Done — next message will start fresh with the language menu.");
