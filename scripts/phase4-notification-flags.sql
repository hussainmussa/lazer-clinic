-- ============================================================================
-- Silky Touch — Phase 4: reliable reminders on serverless
-- Records when each appointment's reminders/post-care were sent, so the cron
-- never double-sends (or silently misses one after a skipped run). Replaces the
-- old in-memory guard, which resets on every serverless invocation.
--
-- Safe to run multiple times. Paste into: Supabase → SQL Editor → Run.
-- ============================================================================
alter table public.appointments
  add column if not exists reminder_24h_at timestamptz,
  add column if not exists reminder_2h_at  timestamptz,
  add column if not exists postcare_at     timestamptz;
