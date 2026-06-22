# WhatsApp Bot — Go-Live Checklist (production number)

Move the bot from the Twilio **sandbox** to the clinic's dedicated WhatsApp number.

- **Number:** `+972 53 560 5685`  → E.164 `+972535605685`  (a number purchased through Twilio)
- **Display name:** Silky Touch by Haia Dabbah
- **Inbound webhook:** `https://lazer-clinic.vercel.app/api/webhook/incoming`
- ✅ **Fresh Twilio number — no migration needed.** It was never on a personal WhatsApp account, so there's nothing to "free up." You can receive the Meta verification code right in the Twilio console.

☐ = you / Haia · 🤖 = Claude can do once the number is approved

> **Launching UNVERIFIED.** Meta business verification is **skipped for now** — the
> unverified tier allows ~250 business-initiated conversations/24h, plenty for one
> clinic. Inbound chats + bot replies are effectively unlimited. Only do Step 1
> later, if/when proactive volume grows. The **must-do launch path is Steps 2–3**.

---

## 0. Prerequisites (Haia)
- ☐ A **Meta Business account** (business.facebook.com) for the clinic — free, created in minutes (this is the container the number lives in; **no document submission / verification needed for launch**).
- ☐ The number **+972535605685** already purchased in Twilio with SMS/voice capability (✅ confirmed — owned by the account, SMS + voice enabled). The verification code arrives in the Twilio console, so no physical SIM is required.
- ☐ Twilio account with billing enabled (the real sender + WhatsApp conversations are paid; the sandbox was free).

## 1. (LATER — optional) Meta Business verification
- Only needed to raise limits beyond ~250 business-initiated conversations/day.
- ☐ When you need it: business.facebook.com → **Settings → Security Center → Business verification** → submit the clinic's legal name, address, and one official document (עוסק מורשה / company registration / utility bill). Name + address must match exactly.
- Skip this for launch; revisit if proactive volume grows.

## 2. Register the WhatsApp sender in Twilio
- ☐ Twilio Console → **Messaging → Senders → WhatsApp senders → Create new sender**.
- ☐ Connect/select the clinic's **Meta Business account (WABA)** when prompted (Facebook login).
- ☐ Enter the number **+972535605685**, choose **SMS or voice** verification, enter the code Twilio sends (it shows in the console / Monitor → Logs).
- ☐ Set the **display name**: `Silky Touch by Haia Dabbah` (Meta reviews this — can take time).
- ☐ Fill the business profile (logo, description, hours) — optional but looks professional.

## 3. Point the webhook at production
- ☐ On the new sender's config, set **"When a message comes in"** to:
  `https://lazer-clinic.vercel.app/api/webhook/incoming`  (method **POST**)
- 🤖 `TWILIO_WHATSAPP_NUMBER` is already set to `whatsapp:+972535605685` in Vercel (and `.env.local`). It takes effect on the next production deploy.

## 4. Message templates (for proactive messages only)
The bot's **replies inside a live chat** need no template. But messages sent **outside the 24-hour window** (appointment reminders, post-care, rebook nudges) **must** be approved templates.
- ☐ Submit templates in **Twilio Content Template Builder** (or Meta) — EN + HE + AR.
- ☐ After approval, paste the IDs into Vercel env: `WHATSAPP_REBOOK_CONTENT_SID`, and (recommended) convert the reminder + post-care sends to templates too.
- 🤖 I'll wire the approved template IDs into the code/env once you have them.

## 5. Smoke test (after approval)
- ☐ From any phone (no "join" needed now), message **+972 53 560 5685**.
- ☐ Bot replies, routes a concern, and can book.
- 🤖 I'll watch the production logs and confirm the booking lands in the CRM at `lazer-clinic.vercel.app`.

---

## Timeline
- Hands-on work: ~half a day, most of which is 🤖 on my side (webhook + env + templates).
- **The wait is Meta** — number + display-name + template approval (and verification, if you do it later) typically **a few days to ~2 weeks**. Steps 1, 2, and 4 all run in parallel.

## What stays the same
- The CRM, the database, and all existing conversation logging are unchanged — every chat keeps landing in the production website in real time. Only the *phone number clients message* changes from the sandbox to +972 53 560 5685.
