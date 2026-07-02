import { intlLocale } from "@/lib/format";
import type { Locale } from "@/types/database";

/**
 * Money helpers for the point-of-sale. All money in the DB is stored as integer
 * AGOROT (1 ₪ = 100 agorot) — never floats. Convert to/from shekels ONLY at the
 * UI boundary (dialog inputs), and always render amounts via `formatAgorot`
 * inside a `dir="ltr"` tabular-nums span so RTL locales keep the currency and
 * digits laid out correctly.
 */

/** Format integer agorot as a localized ILS currency string, e.g. "₪123.45". */
export function formatAgorot(agorot: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: "ILS",
  }).format(agorot / 100);
}

/** Shekels (possibly fractional, from a UI input) → integer agorot. */
export function shekelsToAgorot(shekels: number): number {
  return Math.round(shekels * 100);
}

/** Integer agorot → shekels (for seeding a UI input). */
export function agorotToShekels(agorot: number): number {
  return agorot / 100;
}
