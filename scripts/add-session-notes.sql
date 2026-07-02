-- ============================================================================
-- Silky Touch — Per-session treatment notes
--
-- One record per treatment session (usually a completed appointment) capturing
-- what was done: free-text note plus a few structured laser-relevant fields
-- (area treated, device/energy settings, skin reaction, aftercare given, and
-- guidance for the next session).
--
-- Safe to run multiple times (idempotent). Paste into:
--   Supabase Dashboard → SQL Editor → New query → Run
--
-- RLS is ON with NO policies, mirroring time_entries: the table is reachable
-- only via the service-role key. The client detail page and its server actions
-- use the admin client and gate writes in code (lib/rbac.ts → clinician/admin).
-- ============================================================================

create table if not exists public.session_notes (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients(id) on delete cascade,
  -- The session this note belongs to. Nullable so a note can be attached to a
  -- walk-in with no appointment row; unique when set (one note per appointment).
  appointment_id  uuid references public.appointments(id) on delete cascade,
  treatment_id    uuid references public.treatments(id) on delete set null,
  session_date    date not null default current_date,
  note            text,            -- free-text: what was done / clinician remarks
  area_treated    text,            -- e.g. "underarms, lower legs"
  device_settings text,            -- device / energy / fluence / spot size
  skin_reaction   text,            -- client reaction / skin response observed
  aftercare       text,            -- products applied / aftercare given
  next_guidance   text,            -- guidance for the next session
  created_by      uuid references public.staff(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists session_notes_client_idx on public.session_notes(client_id);
-- At most one session note per appointment (enables upsert on appointment_id).
create unique index if not exists session_notes_appointment_uniq
  on public.session_notes(appointment_id) where appointment_id is not null;

-- Reuse the shared updated_at trigger (created in phase2-client-handling.sql).
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists session_notes_set_updated_at on public.session_notes;
create trigger session_notes_set_updated_at
  before update on public.session_notes
  for each row execute function public.set_updated_at();

-- RLS on, NO policies ⇒ reachable only via the service-role key (admin client).
alter table public.session_notes enable row level security;

-- Quick check (optional):
--   select to_regclass('public.session_notes');
-- ============================================================================
