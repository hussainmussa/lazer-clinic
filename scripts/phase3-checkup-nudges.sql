-- ============================================================================
-- Silky Touch — Phase 3: automated check-up / rebook nudges
-- Adds a single column so the check-ups cron can remember when it last nudged a
-- course, and never message the same client twice for the same due cycle.
--
-- Safe to run multiple times. Paste into: Supabase → SQL Editor → Run.
-- ============================================================================
alter table public.treatment_courses
  add column if not exists last_nudge_at timestamptz;
