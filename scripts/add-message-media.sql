-- Stores the public URL of an inbound WhatsApp image so staff see it in the
-- dashboard chat. Run once in the Supabase SQL editor.
alter table messages add column if not exists media_url text;
