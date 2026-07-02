-- Notifications log: one row per outbound business-initiated message (reminder,
-- post-care, wellbeing, rebook nudge, or a manual send), with delivery status so
-- the dashboard can show what went out and what failed. Run once in Supabase.
--
-- RLS is ON with no policies — only the service-role (server) writes/reads these;
-- the dashboard reads them server-side behind the staff auth gate.
create table if not exists notifications (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete set null,
  client_id      uuid references clients(id) on delete set null,
  type           text not null,   -- reminder_48h|reminder_24h|reminder_2h|postcare|wellbeing|rebook|manual
  channel        text not null default 'whatsapp',
  status         text not null,   -- sent | failed
  error          text,
  created_at     timestamptz not null default now()
);

create index if not exists notifications_created_idx on notifications (created_at desc);

alter table notifications enable row level security;
