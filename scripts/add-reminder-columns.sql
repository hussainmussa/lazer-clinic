-- Adds the 2-day reminder + post-treatment wellbeing check-up dedupe columns.
-- Run once in the Supabase SQL editor.
alter table appointments add column if not exists reminder_48h_at timestamptz;
alter table appointments add column if not exists wellbeing_at timestamptz;
