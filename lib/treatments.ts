import type { Treatment, Locale } from "@/types/database";

/** Treatment info fields that have per-language (_he / _ar) variants. */
export type TreatmentI18nField =
  | "description"
  | "ideal_for"
  | "contraindications"
  | "prep_instructions";

/**
 * A treatment's text field in the given UI locale. The base columns
 * (description, ideal_for, …) hold the English text; `${field}_he` / `_ar`
 * hold the translations from the phase-5 migration. Falls back to the English
 * base whenever a translation is missing/empty, so the UI is never blank.
 */
export function treatmentField(
  tr: Treatment,
  field: TreatmentI18nField,
  locale: Locale,
): string {
  const base = (tr[field] as string | null) ?? "";
  if (locale === "en") return base;
  const translated =
    (tr[`${field}_${locale}` as keyof Treatment] as string | null | undefined) ??
    "";
  return translated.trim() ? translated : base;
}
