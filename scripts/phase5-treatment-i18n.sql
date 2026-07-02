-- Phase 5: translatable treatment info fields.
-- The existing description / ideal_for / contraindications / prep_instructions
-- columns remain the English (base) text; these add Hebrew + Arabic versions.
-- Nullable: the app falls back to the base (English) column when a translation
-- is empty, so nothing breaks before translations are filled in.
alter table public.treatments
  add column if not exists description_he       text,
  add column if not exists description_ar       text,
  add column if not exists ideal_for_he         text,
  add column if not exists ideal_for_ar         text,
  add column if not exists contraindications_he text,
  add column if not exists contraindications_ar text,
  add column if not exists prep_instructions_he text,
  add column if not exists prep_instructions_ar text;
