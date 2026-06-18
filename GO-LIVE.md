# Silky Touch — Go-Live Runbook

From sandbox-on-a-laptop to a production clinic CRM + WhatsApp bot.
Work top to bottom. ☐ = you, 🤖 = Claude can do/has done.

---

## 0. Pending database migrations (run first)
Supabase → SQL Editor → paste each → Run. (Phase 2 already applied.)

- ☐ `scripts/phase3-checkup-nudges.sql` — `treatment_courses.last_nudge_at`
- ☐ `scripts/phase4-notification-flags.sql` — reminder/post-care send flags

Without these, the check-ups cron and the reliable reminders cron will error.

---

## 1. Deploy the app (Vercel)
- ☐ Push this repo to GitHub.
- ☐ Vercel → New Project → import the repo (framework auto-detected: Next.js).
- ☐ Add all env vars (section 4) under **Production**.
- ☐ Deploy. You'll get `https://<project>.vercel.app`.
- ☐ (Optional) add a custom domain in Vercel → Domains.
- 🤖 `vercel.json` already defines the cron schedules; `next build` passes.

---

## 2. WhatsApp: Sandbox → Business  ⏳ *start this first — approval takes days*
Today the sender is the shared sandbox `+14155238886` (test numbers only).

- ☐ Meta Business account, verified.
- ☐ Twilio → Messaging → WhatsApp senders → register a **real number** to your
  WhatsApp Business Account; get the display name approved.
- ☐ Get **message templates** approved (section 5).
- ☐ Set the sender's **inbound webhook** to
  `https://<your-domain>/api/webhook/incoming` (POST).
- ☐ Update `TWILIO_WHATSAPP_NUMBER` to the production sender.

Note: free-form bot **replies inside an active 24h conversation** need no template.
**Business-initiated** messages (reminders, post-care, rebook nudges) are sent
outside that window and **must** be approved templates.

---

## 3. Cron scheduling
`vercel.json` registers:
- `/api/cron/reminders` every 15 min
- `/api/cron/checkups` daily 09:00

- ☐ Vercel Cron auth: just set `CRON_SECRET` in env — Vercel sends it as a
  Bearer header automatically; the routes already check it.
- ⚠️ **Vercel Hobby runs crons once/day only.** The 15-min reminder cadence needs
  Vercel **Pro**, OR use an external scheduler (cron-job.org / Upstash QStash /
  GitHub Actions) hitting the URLs with `?secret=<CRON_SECRET>`.

---

## 4. Environment variables (set all in Vercel → Production)
```
NEXT_PUBLIC_SUPABASE_URL          # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY     # Supabase anon key (public)
SUPABASE_SERVICE_ROLE_KEY         # server-only — never NEXT_PUBLIC
OPENAI_API_KEY                    # bot replies
TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
TWILIO_WHATSAPP_NUMBER            # whatsapp:+<your production number>
WHATSAPP_LANG_CONTENT_SID         # approved template SIDs
WHATSAPP_TIMESLOTS_CONTENT_SID
WHATSAPP_REBOOK_CONTENT_SID       # NEW — set after approval (section 5)
CRON_SECRET                       # long random string
SPAM_BURST_MAX / SPAM_COOLDOWN_SEC / SPAM_HOURLY_MAX / SPAM_DAILY_MAX / SPAM_ON_LIMIT
```

---

## 5. WhatsApp template drafts (submit in Twilio Content / Meta)
Each has one `{{1}}` variable the code fills with the localized text. Submit EN +
HE + AR (or a single multi-language template). After approval, paste the SID into
the matching env var.

- **Rebook nudge** → `WHATSAPP_REBOOK_CONTENT_SID` (wired already)
  - EN: `{{1}}`  (code sends: "Silky Touch: you're due for your next … session …")
- **Appointment reminder** (24h & 2h) and **Post-care** are currently sent
  **free-form** in `app/api/cron/reminders/route.ts` — fine inside the 24h window,
  but for reliable production delivery they should become templates too. Draft text
  already exists in that file (`reminderText`, `aftercareText`). 🤖 I can switch
  these to template sends once you have the SIDs — just ask.

---

## 6. Supabase auth
- ☐ Auth → URL Configuration → set **Site URL** + add the Vercel/custom domain to
  **Redirect URLs**, so staff login works in production.

---

## 7. Data & accounts cleanup
- ☐ Remove the test admin `admin@silkytouch.test` (Staff page, or delete the auth
  user in Supabase).
- ☐ Seed the real owner's admin: `node scripts/seed-admin.mjs <email> <password>`.
- ☐ Set **real prices** on the new treatments (Treatments page) — current values
  are estimates.

---

## 8. Smoke test (after deploy + production WhatsApp live)
- ☐ Log in at the production URL.
- ☐ From an opted-in phone, message the WhatsApp number → bot replies, routes a
  concern to a service, and can book.
- ☐ Booking shows in Appointments + on the client page.
- ☐ Hit `/api/cron/reminders?secret=…` and `/api/cron/checkups?secret=…` manually
  once → check the JSON `sent` array.
- ☐ Confirm a reminder + post-care + a rebook nudge deliver (within the 24h window
  for free-form, or via template).

---

## Known follow-ups (non-blocking)
- Convert reminder + post-care sends to approved templates (section 5).
- Dashboard "due follow-ups" panel (task chip filed).
- Body/Facial treatment categories (task chip filed).
