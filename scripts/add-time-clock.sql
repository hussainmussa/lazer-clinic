-- Staff time clock (kiosk): per-worker PIN + shift punches + manager password.
-- Run once in the Supabase SQL editor.

-- Per-worker PIN for the kiosk, hashed (scrypt "salt:hash"). Never store raw.
alter table staff add column if not exists pin_hash text;

-- One row per shift. clock_out_at IS NULL  ⇒  worker is currently clocked in.
create table if not exists time_entries (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references staff(id) on delete cascade,
  clock_in_at  timestamptz not null default now(),
  clock_out_at timestamptz,
  source       text not null default 'kiosk',   -- kiosk | manager
  note         text,                             -- manager adjustment note
  edited_by    uuid references staff(id),        -- set when a manager edits/forces
  created_at   timestamptz not null default now()
);

create index if not exists time_entries_staff_idx on time_entries (staff_id, clock_in_at desc);
-- Fast lookup + guarantees at most one OPEN shift per worker.
create unique index if not exists time_entries_one_open_idx
  on time_entries (staff_id) where clock_out_at is null;

-- Single-row config table holding the global manager password (hashed).
create table if not exists time_clock_config (
  id            boolean primary key default true check (id),
  manager_pw_hash text,
  updated_at    timestamptz not null default now()
);
insert into time_clock_config (id) values (true) on conflict do nothing;

-- RLS on, NO policies ⇒ reachable only via the service-role key. The kiosk is
-- unauthenticated and uses the admin client (like the Twilio webhook); the
-- authenticated admin pages also use the admin client for these tables.
alter table time_entries enable row level security;
alter table time_clock_config enable row level security;
