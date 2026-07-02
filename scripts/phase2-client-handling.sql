-- ============================================================================
-- Silky Touch — Phase 2: per-client "handling"
-- Treatment courses · Owner + pipeline · Follow-up tasks · Intake & consent
--
-- Safe to run multiple times (idempotent). Paste into:
--   Supabase Dashboard → SQL Editor → New query → Run
--
-- RLS mirrors the existing model: any ACTIVE staff member (authenticated) can
-- read/write. The bot & cron use the service-role key, which bypasses RLS.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) CLIENTS: owner, pipeline stage, structured intake + consent
-- ---------------------------------------------------------------------------
alter table public.clients
  add column if not exists assigned_to uuid references public.staff(id) on delete set null,
  add column if not exists pipeline_stage text not null default 'lead',
  add column if not exists intake jsonb,
  add column if not exists consent_signed_at timestamptz;

alter table public.clients drop constraint if exists clients_pipeline_stage_check;
alter table public.clients add constraint clients_pipeline_stage_check
  check (pipeline_stage in ('lead','consult','active','maintenance','dormant'));

create index if not exists clients_assigned_to_idx  on public.clients(assigned_to);
create index if not exists clients_pipeline_stage_idx on public.clients(pipeline_stage);

-- One-time backfill: derive an initial pipeline stage from the existing status.
-- Only touches rows still at the 'lead' default, so it won't overwrite a stage
-- a staff member has already set (safe on re-run).
update public.clients set pipeline_stage = case
    when status = 'completed'        then 'maintenance'
    when status in ('active','booked') then 'active'
    else 'lead'
  end
where pipeline_stage = 'lead';

-- ---------------------------------------------------------------------------
-- 2) TREATMENT COURSES (multi-session plans, e.g. "legs — 3 of 6")
-- ---------------------------------------------------------------------------
create table if not exists public.treatment_courses (
  id                 uuid primary key default gen_random_uuid(),
  client_id          uuid not null references public.clients(id) on delete cascade,
  treatment_id       uuid not null references public.treatments(id) on delete restrict,
  total_sessions     int  not null default 1 check (total_sessions  >= 1),
  completed_sessions int  not null default 0 check (completed_sessions >= 0),
  status             text not null default 'active'
                       check (status in ('active','completed','paused','cancelled')),
  interval_weeks     int,          -- recommended spacing between sessions
  notes              text,
  started_at         date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists treatment_courses_client_idx on public.treatment_courses(client_id);

-- Link appointments to a course (optional).
alter table public.appointments
  add column if not exists course_id uuid references public.treatment_courses(id) on delete set null;
create index if not exists appointments_course_idx on public.appointments(course_id);

-- ---------------------------------------------------------------------------
-- 3) FOLLOW-UP TASKS (per-client to-dos with due dates)
-- ---------------------------------------------------------------------------
create table if not exists public.follow_ups (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients(id) on delete cascade,
  assigned_to  uuid references public.staff(id) on delete set null,
  title        text not null,
  due_date     date,
  done         boolean not null default false,
  created_by   uuid references public.staff(id) on delete set null,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists follow_ups_client_idx on public.follow_ups(client_id);
create index if not exists follow_ups_open_idx   on public.follow_ups(done, due_date);

-- ---------------------------------------------------------------------------
-- 4) updated_at trigger for treatment_courses
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists treatment_courses_set_updated_at on public.treatment_courses;
create trigger treatment_courses_set_updated_at
  before update on public.treatment_courses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5) ROW LEVEL SECURITY — active staff can manage; service-role bypasses RLS
-- ---------------------------------------------------------------------------
alter table public.treatment_courses enable row level security;
alter table public.follow_ups        enable row level security;

drop policy if exists "active staff manage courses" on public.treatment_courses;
create policy "active staff manage courses" on public.treatment_courses
  for all to authenticated
  using (public.is_active_staff())
  with check (public.is_active_staff());

drop policy if exists "active staff manage follow_ups" on public.follow_ups;
create policy "active staff manage follow_ups" on public.follow_ups
  for all to authenticated
  using (public.is_active_staff())
  with check (public.is_active_staff());

-- ---------------------------------------------------------------------------
-- Done. Quick check (optional):
--   select column_name from information_schema.columns
--   where table_name = 'clients' and column_name in
--     ('assigned_to','pipeline_stage','intake','consent_signed_at');
--   select to_regclass('public.treatment_courses'), to_regclass('public.follow_ups');
-- ============================================================================
