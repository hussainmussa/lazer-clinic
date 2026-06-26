# Resume notes — session handoff

After `/clear`, tell Claude: **"read RESUME.md"**. (Key facts are also in auto-memory.)

## 🔴 PENDING — run in the Supabase SQL editor (verified against the LIVE DB 2026-06-27)
Reminders/check-ups have **never sent a single message** because these columns the cron
selects are MISSING — the query errors and silently returns no rows every run.
(`reminder_48h_at`, `wellbeing_at`, `messages.media_url` ALREADY exist — do NOT re-add.)
```sql
-- The 3 columns the reminders cron needs but that are missing (phase4-notification-flags.sql)
alter table public.appointments
  add column if not exists reminder_24h_at timestamptz,
  add column if not exists reminder_2h_at  timestamptz,
  add column if not exists postcare_at     timestamptz;
```
Then run the whole **`scripts/add-clinic-schedule.sql`** — the `clinic_hours` table is also
missing, so bot working-hours run on the hardcoded fallback. Optional:
`alter publication supabase_realtime add table conversations;`

⚠️ Even after the SQL, reminders only deliver to clients **inside** WhatsApp's 24h window
until approved **templates** are set — see `docs/whatsapp-templates.md`. Cron is now
template-ready (`WHATSAPP_<TYPE>_CONTENT_SID_<LANG>`), free-form fallback otherwise.
And the 15-min cadence needs the new **`.github/workflows/cron-reminders.yml`** (Vercel
Hobby runs crons once/day) — add `CRON_SECRET` + `APP_BASE_URL` repo secrets to enable it.

## ⏳ Undeployed commit
- `e8d2908` "UI: mobile day agenda, dashboard impact strip, real logo" is committed locally but **NOT deployed**. Build + lint pass. Deploy with `vercel --prod` when ready. (No DB dependency — safe to deploy anytime.)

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
