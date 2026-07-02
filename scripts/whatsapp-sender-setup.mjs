// One-shot: stage the WhatsApp sender's full Twilio config (display name,
// business profile, inbound webhook) in a single API call. Run this the moment
// Meta reinstates the WABA and the sender goes ONLINE.
//
//   node scripts/whatsapp-sender-setup.mjs            # apply CONFIG below
//   node scripts/whatsapp-sender-setup.mjs --status   # just print current status
//   node scripts/whatsapp-sender-setup.mjs --webhook  # set webhook only (safe while OFFLINE)
//
// Reads TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN from .env.local.
//
// NOTE: Meta-facing profile fields (name, about, address…) are LOCKED while the
// sender/WABA is disabled — Twilio returns error 63100 ("body empty"). The webhook
// can be set anytime. So: run --webhook now, and the full apply once ONLINE.
import { readFileSync } from "node:fs";

// ── Minimal .env.local loader (KEY=value lines) ──────────────────────────────
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const SID = env.TWILIO_ACCOUNT_SID;
const TOKEN = env.TWILIO_AUTH_TOKEN;
if (!SID || !TOKEN) {
  console.error("Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN in .env.local");
  process.exit(1);
}
const auth = "Basic " + Buffer.from(`${SID}:${TOKEN}`).toString("base64");

// ── CONFIG — the number is final; swap the ⟪placeholders⟫ once Haia replies ───
const CONFIG = {
  senderId: "whatsapp:+972535605685",
  webhook: {
    callback_url: "https://lazer-clinic.vercel.app/api/webhook/incoming",
    callback_method: "POST",
  },
  // Profile = the public WhatsApp business card clients see. Not verification.
  // Values from Haia's עוסק מורשה (#205529316) + the details he sent.
  profile: {
    name: "Silky Touch by Haia", // display name (Meta reviews this separately)
    about: "Silky Touch by Haia — laser & aesthetics", // the "about" line under the name
    vertical: "BEAUTY", // Beauty / Spa / Salon — fits a laser & aesthetics clinic
    description: "Laser & aesthetic treatments at Silky Touch by Haia, Deir al-Asad.",
    address: "Deir al-Asad",
    emails: [{ email: "Silkytouch.byhaia@gmail.com", label: "Email" }],
    websites: [], // none provided; add IG/FB/website here later if wanted
    logo_url: "https://lazer-clinic.vercel.app/silky-touch-logo.png",
  },
};

const BASE = "https://messaging.twilio.com/v2/Channels/Senders";

async function findSender() {
  const res = await fetch(`${BASE}?Channel=whatsapp`, { headers: { Authorization: auth } });
  const j = await res.json();
  const s = (j.senders ?? []).find((x) => x.sender_id === CONFIG.senderId);
  if (!s) throw new Error(`Sender ${CONFIG.senderId} not found on this account`);
  return s;
}

function printStatus(s) {
  console.log(`  sender:  ${s.sender_id}`);
  console.log(`  sid:     ${s.sid}`);
  console.log(`  status:  ${s.status}`);
  console.log(`  display: ${s.profile?.name ?? "(none)"}`);
  console.log(`  webhook: ${s.webhook?.callback_url || "(none)"}`);
  for (const r of s.offline_reasons ?? []) {
    if (r.code && r.code !== "0") console.log(`  ⚠ offline ${r.code}: ${r.message}`);
  }
}

async function update(sid, body, label) {
  const res = await fetch(`${BASE}/${sid}`, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await res.json();
  if (j.code) {
    console.log(`  ✗ ${label}: error ${j.code} — ${j.message}`);
    return false;
  }
  console.log(`  ✓ ${label}: ok (status now ${j.status})`);
  return true;
}

// ── Main ─────────────────────────────────────────────────────────────────────
const mode = process.argv[2];
const sender = await findSender();

console.log("Current sender state:");
printStatus(sender);
console.log("");

if (mode === "--status") process.exit(0);

if (mode === "--webhook") {
  await update(sender.sid, { webhook: CONFIG.webhook }, "webhook");
  process.exit(0);
}

// Full apply: webhook always; profile/name only meaningful once ONLINE.
await update(sender.sid, { webhook: CONFIG.webhook }, "webhook");

if (!String(sender.status).toUpperCase().startsWith("ONLINE")) {
  console.log(
    "\n  ⏸ Sender is not ONLINE — skipping the profile/display-name push" +
      " (Meta-facing fields are locked while disabled; re-run once it's ONLINE).",
  );
  process.exit(0);
}

if (CONFIG.profile.description.includes("⟪")) {
  console.log("\n  ⚠ Profile still has ⟪placeholders⟫ — fill CONFIG.profile before applying.");
  process.exit(1);
}
await update(sender.sid, { profile: CONFIG.profile }, "profile + display name");
console.log("\nDone. Verify in Twilio Console → Messaging → Senders.");
