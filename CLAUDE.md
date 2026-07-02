# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**Silky Touch** — a CRM + WhatsApp AI booking bot for a laser/aesthetics clinic. Staff use a Next.js admin app to manage clients, appointments, treatments and live conversation handoffs. Clients message a Twilio WhatsApp number; an LLM-driven bot answers (in EN/HE/AR), routes concerns to treatments, and books/cancels/reschedules appointments — escalating to human staff when asked.

## Commands

```bash
npm run dev      # next dev --turbopack (runs on :3000)
npm run build    # next build --turbopack
npm run lint     # eslint
```

No test runner is configured. To exercise the bot end-to-end, the app must run locally with an ngrok tunnel pointed at Twilio's webhook (see memory: "WhatsApp bot run setup"). Cron routes can be hit manually: `GET /api/cron/reminders?secret=$CRON_SECRET`.

The `scripts/*.mjs` are one-off Node admin scripts run directly (`node scripts/seed-admin.mjs <email> <password>`); `scripts/*.sql` are migrations pasted into the Supabase SQL editor by hand (tracked in `GO-LIVE.md`).

## Architecture

### Two clients, one shared Supabase DB
This admin app and the (future/separate) bot write into the **same** Supabase Postgres. `types/database.ts` is the hand-maintained mirror of that live schema — regenerate with `npx supabase gen types`, don't edit columns by hand. Enum-like columns (`role`, `status`, …) are plain `text` in the DB; the TS unions are app-level narrowing only, **not** DB constraints.

### Three Supabase client factories — pick deliberately
- `lib/supabase/server.ts` (`createClient`) — anon key, bound to request cookies, **respects RLS**. Default for Server Components / Server Actions.
- `lib/supabase/client.ts` — browser client for Client Components.
- `lib/supabase/admin.ts` (`createAdminClient`) — **service-role key, BYPASSES RLS**. Server-only (route handlers, `"use server"`). Never import into a Client Component. Used by the unauthenticated WhatsApp webhook and privileged ops like creating staff auth users.

### Auth & access control (defense in depth)
- `middleware.ts` → `lib/supabase/middleware.ts` (`updateSession`) refreshes the session on every non-static request.
- `app/(app)/layout.tsx` gates all authenticated pages: confirms an **active staff** row (`lib/auth.ts` `getSessionStaff`), else signs out via `<AccountInactive>`.
- `lib/rbac.ts` `can(role, resource, action)` + `navItemsForRole` drive **UI affordances only** (hiding nav, disabling buttons). The real enforcement is **database RLS policies** — the matrix mirrors them but does not replace them. Roles: `secretary`, `clinician`, `admin`.
- There is **no signup flow**. The first admin is seeded with the service-role key via `scripts/seed-admin.mjs` (see memory: "Supabase admin bootstrap").

### Internationalization (next-intl, no URL routing)
EN / HE / AR, with HE/AR right-to-left. Locale comes from a **cookie** (mirrored to `staff.preferred_language`), not a URL segment — see `i18n/request.ts` and `lib/locale.ts`. `i18n/config.ts` owns `locales`, `rtlLocales`, `dirForLocale`. UI strings live in `messages/{en,he,ar}.json` — **keep all three in sync** when adding keys. The bot replies in the *client's* chosen language (`clients.preferred_language`), independent of staff UI locale.

### The WhatsApp bot pipeline (`app/api/webhook/incoming/route.ts`)
Unauthenticated Twilio inbound webhook, `runtime = "nodejs"`. Flow:
1. **Verify** the Twilio HMAC signature (`lib/twilio-signature.ts`) over URL + form params.
2. **Spam guard** (`lib/spam-guard.ts`): per-phone rate limiting + global reply budget, configured via `SPAM_*` env vars; can hand off / warn / go silent on limit.
3. **Media** (`lib/media.ts`): images noted, audio transcribed (Whisper).
4. First contact → language menu; the reply digit sets `clients.preferred_language`.
5. **Persist** client / conversation / message rows, then generate a reply and respond with TwiML.

Handoff keywords (in all 3 languages) flip the conversation to `handoff_pending`; staff take over from the `/handoffs` and `/conversations/[id]` pages, which run live (Supabase realtime). Conversation lifecycle: `bot_active → handoff_pending → human_active → closed`.

### Reply engine (`lib/bot-reply.ts`)
Vercel AI SDK + OpenAI. `generateReply()` runs `generateText` with `stopWhen: stepCountIs(8)` and a set of **tools** the model calls to act on the DB: `checkAvailability`, `offerTimeSlots`, `bookAppointment`, `escalateToHuman`, `listMyAppointments`, `cancelAppointment`, `rescheduleAppointment`, `getClientSummary`, `getTreatmentPrep`. The system prompt is built from the **active treatment catalog** (cached in-memory ~60s in the webhook to skip a round-trip per message). If `OPENAI_API_KEY` is unset, it falls back to localized **rule-based** replies (`llmEnabled()` gates this). Treatments carry `ideal_for` text that drives concern→service routing.

### Outbound WhatsApp & business-initiated messages (`lib/whatsapp.ts`)
Free-form replies are allowed only inside the 24h conversation window. Business-initiated messages (reminders, post-care, rebook nudges) sent outside it **require approved Twilio templates** — referenced by `WHATSAPP_*_CONTENT_SID` env vars. Some cron sends are still free-form (see `GO-LIVE.md` §5).

### Cron jobs (`vercel.json` → `app/api/cron/*`)
- `/api/cron/reminders` every 15 min — appointment reminders + post-care.
- `/api/cron/checkups` daily 09:00 — rebook/checkup nudges.

Both authorize via `CRON_SECRET`, accepted as a `Bearer` header (Vercel Cron sends it automatically) **or** `?secret=`. ⚠️ Vercel Hobby runs crons only once/day — the 15-min cadence needs Pro or an external scheduler.

### UI conventions
App Router with the `(app)` route group for authenticated pages. Each page folder typically has `page.tsx` + colocated `actions.ts` (`"use server"` Server Actions) + `error.tsx` + `loading.tsx` + dialog/manager Client Components. UI primitives are shadcn/ui in `components/ui/` (Base UI + Tailwind v4). Shared shell in `components/shell/`, providers in `components/providers/`. Status colors are centralized in `lib/status-styles.ts`. Tailwind v4 config lives in `app/globals.css` (no `tailwind.config`).

## Deployment

`GO-LIVE.md` is the production runbook (Vercel deploy, Twilio sandbox→business migration, env vars, template approvals, smoke tests). Required env vars are listed there and in `.env.local.example`. The schema migrations in `scripts/phase*.sql` must be applied in Supabase before the corresponding crons will work.
