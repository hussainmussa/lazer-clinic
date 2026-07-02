-- Clinic weekly hours + closures (days off / holidays / vacations / custom hours).
-- Run once in the Supabase SQL editor. RLS is ON with no policies, so only the
-- service-role (server) touches these — the app gates writes to admins in code.

create table if not exists clinic_hours (
  weekday    smallint primary key check (weekday between 0 and 6), -- 0 = Sunday
  is_open    boolean not null default true,
  open_time  text not null default '09:00',
  close_time text not null default '18:00'
);

-- Default week: Sun-Thu (0-4) open 09:00-18:00, Fri-Sat (5-6) closed.
insert into clinic_hours (weekday, is_open, open_time, close_time) values
  (0, true,  '09:00', '18:00'),
  (1, true,  '09:00', '18:00'),
  (2, true,  '09:00', '18:00'),
  (3, true,  '09:00', '18:00'),
  (4, true,  '09:00', '18:00'),
  (5, false, '09:00', '18:00'),
  (6, false, '09:00', '18:00')
on conflict (weekday) do nothing;

create table if not exists clinic_closures (
  id         uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date   date not null,
  open_time  text,            -- null = fully closed; set = custom hours for the range
  close_time text,
  reason     text,
  created_at timestamptz not null default now()
);

alter table clinic_hours    enable row level security;
alter table clinic_closures enable row level security;
