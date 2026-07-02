-- Track who cancelled an appointment (and when), so the Cancelled tab can show it.
-- cancelled_by holds a staff member's name, or the sentinel 'client' when the
-- customer cancelled via the WhatsApp bot. Run once in the Supabase SQL editor.
alter table public.appointments
  add column if not exists cancelled_by text,
  add column if not exists cancelled_at timestamptz;
