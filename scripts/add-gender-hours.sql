-- Gender-segregated clinic hours: designate time windows as women-only / men-only
-- so bookings for a client land only in the window matching their gender.
-- Run once in the Supabase SQL editor.

-- Client gender, used to route bookings. null = unknown (bot asks / staff sets).
alter table clients add column if not exists gender text
  check (gender in ('male', 'female'));

-- Time windows that reserve part of a weekday for one gender. A weekday with NO
-- windows is "everyone" (current behaviour). Times outside any window on a day
-- that HAS windows stay "everyone" (mixed). weekday 0 = Sunday; times "HH:MM".
create table if not exists clinic_gender_windows (
  id         uuid primary key default gen_random_uuid(),
  weekday    smallint not null check (weekday between 0 and 6),
  start_time text not null,
  end_time   text not null,
  gender     text not null check (gender in ('male', 'female')),
  created_at timestamptz not null default now()
);
create index if not exists clinic_gender_windows_weekday_idx
  on clinic_gender_windows (weekday, start_time);

-- RLS on, no policies ⇒ service-role only (writes gated to admins in code),
-- matching clinic_hours / clinic_closures.
alter table clinic_gender_windows enable row level security;
