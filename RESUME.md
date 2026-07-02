# Resume notes — session handoff

After `/clear`, tell Claude: **"read RESUME.md"**. (Key facts are also in auto-memory.)

## ✅ REMINDERS NOW LIVE (fixed 2026-06-27) — Phases 1–3 done
Reminders/check-ups had **never sent** — the cron selected 3 columns missing from the live
DB, so its query silently returned no rows. Fixed + deployed. Done this session:
- **Phase 1 (SQL applied):** added `reminder_24h_at`, `reminder_2h_at`, `postcare_at` and ran
  `scripts/add-clinic-schedule.sql` (clinic_hours). (`reminder_48h_at`, `wellbeing_at`,
  `messages.media_url` already existed.)
- **Phase 2 (deployed):** cron fixes + UI work live in prod (`vercel --prod`).
- **Phase 3 (scheduler):** `CRON_SECRET` rotated 2026-06-27 (new value NOT stored here — it's
  in Vercel prod env). External scheduler set up on **cron-job.org** hitting
  **`https://app.silkytouchbyhaia.com/api/cron/{reminders,checkups}?secret=…`** every 15 min /
  daily 09:00. ⚠️ API is on the **`app.` subdomain** — the apex `silkytouchbyhaia.com` serves
  the marketing page and returns 200 HTML for `/api/*` (don't point crons there).
- Verified working: `{"checked":3,"sent":[]}` 200, no errors, idempotent (no re-sends).

### 🟡 Phase 4 — templates SUBMITTED 2026-06-27, awaiting Meta approval
All 12 templates (reminder/postcare/wellbeing/rebook × EN/HE/AR) created in Twilio + submitted
for approval (category Utility), status `received`. **SIDs recorded in `docs/template-sids.md`.**
Submission succeeded → the WABA CAN submit templates (the previously-restricted Meta account
fear didn't block it). NEXT once each shows `approved`: set its `WHATSAPP_<TYPE>_CONTENT_SID_<LANG>`
env var in Vercel + `vercel --prod`. ⚠️ Do NOT set a SID before it's approved — the cron would
try the template, Twilio rejects it, and the free-form fallback won't trigger (it only fires when
no SID is set), breaking the currently-working in-window sends. Check status:
`GET https://content.twilio.com/v1/Content/<SID>/ApprovalRequests` → `whatsapp.status`.
(`.github/workflows/cron-reminders.yml` is an alt scheduler for once GitHub push works — currently
using cron-job.org.)

## ✅ Live state
- Bot LIVE on Israeli SIM **+972529339624** (gpt-4.1-mini). Webhook → `https://lazer-clinic.vercel.app/api/webhook/incoming`.
- **`OPENAI_MODEL=gpt-4.1-mini`** in Vercel prod — switched because gpt-4.1 hit a 30k TPM rate limit (Tier 1) and bookings failed with 429. User added credits; flip back to `gpt-4.1` once the tier bumps (~7 days). The booking/safety checks are enforced in code regardless of model.
- Domain: `silkytouchbyhaia.com` (EN + `/ar`), dashboard at `app.silkytouchbyhaia.com`. Twilio acct `AC_REDACTED_TWILIO_SID`, ~$19 balance.

## 🧹 Cleanup TODOs (optional)
- Remove temp `app/api/webhook/voice-capture/route.ts` + clear the VoiceUrls on old Twilio numbers (+972535637619, +15076154945, +16183894716) — leftovers from the verification saga.
- Release the **4 unused Twilio numbers** (~$4.60/mo) — the live sender is the SIM, not Twilio.
- For reminders/checkups to actually SEND: approved WhatsApp **templates** on the new WABA + **15-min cron cadence** (Vercel Pro or a free external scheduler; Hobby runs crons once/day).
- Possible **duplicate appointments** from before the reschedule fix — cancel the wrong ones.
- **GitHub:** local commits are NOT pushed (the PAT lacked Contents:write). Push when the token's fixed; deploys go straight via `vercel --prod`.
- Optional: make the calendar explicitly Israel-tz (currently correct because staff view from Israel).

## Features built this session (so you know they exist)
Delete client; add/edit/disable/**delete** staff; **Clinic hours & days off** settings (Settings → admin) that the bot respects; reminders at **2 days + 1 day + 2 hours** + **post-treatment wellbeing checkup**; handoff fixes (live polling, inbound **image display**, **auto-return to bot after 1h**, sticky return-to-bot button); **timezone fix** (bookings store/display in Israel time — also corrected the 2 old appts); **hide taken slots** when booking; **reschedule no longer duplicates**; **Chats** menu → recent conversations list; Arabic body-area glossary + confirm-the-area; Palestinian-dialect tuning.
