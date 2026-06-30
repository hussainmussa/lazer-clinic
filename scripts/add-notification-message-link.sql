-- Links a logged notification to the conversation message it was mirrored into,
-- so the /notifications list can deep-link to the message in /conversations.
-- Run once in the Supabase SQL editor.
alter table notifications add column if not exists message_id uuid references messages(id) on delete set null;
alter table notifications add column if not exists conversation_id uuid references conversations(id) on delete set null;
