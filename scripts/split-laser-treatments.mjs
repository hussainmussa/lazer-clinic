// Replaces the single "laser-hair-removal" with 5 area-based packages.
//   SR=<service_role> BASE=<rest_url> node scripts/split-laser-treatments.mjs
const H = {
  apikey: process.env.SR,
  Authorization: "Bearer " + process.env.SR,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

const SHARED = {
  description:
    "Permanent hair reduction with medical-grade laser for the selected areas.",
  ideal_for: "Unwanted hair in the selected areas.",
  contraindications:
    "Pregnancy, recent tanning/sun exposure, active skin infection, or photosensitizing medication.",
  prep_instructions:
    "Shave the treatment areas 24 hours before — do NOT shave on the day. Avoid sun exposure and tanning beds for 2 weeks before. Do not wax, pluck, or use hair-removal creams for 4 weeks before. Arrive with clean skin: no makeup, lotion, deodorant, or perfume on the areas.",
  active: true,
};

const variants = [
  {
    slug: "laser-face-neck",
    name_en: "Laser Hair Removal — Face & Neck",
    name_he: "הסרת שיער בלייזר — פנים וצוואר",
    name_ar: "إزالة الشعر بالليزر — الوجه والرقبة",
    duration_min: 20,
    price_range: "₪150–₪300 / session",
  },
  {
    slug: "laser-face-neck-chest",
    name_en: "Laser Hair Removal — Face, Neck & Chest",
    name_he: "הסרת שיער בלייזר — פנים, צוואר וחזה",
    name_ar: "إزالة الشعر بالليزر — الوجه والرقبة والصدر",
    duration_min: 30,
    price_range: "₪250–₪450 / session",
  },
  {
    slug: "laser-face-neck-chest-legs",
    name_en: "Laser Hair Removal — Face, Neck, Chest & Legs",
    name_he: "הסרת שיער בלייזר — פנים, צוואר, חזה ורגליים",
    name_ar: "إزالة الشعر بالليزر — الوجه والرقبة والصدر والساقين",
    duration_min: 75,
    price_range: "₪500–₪900 / session",
  },
  {
    slug: "laser-chest-legs",
    name_en: "Laser Hair Removal — Chest & Legs",
    name_he: "הסרת שיער בלייזר — חזה ורגליים",
    name_ar: "إزالة الشعر بالليزر — الصدر والساقين",
    duration_min: 50,
    price_range: "₪350–₪650 / session",
  },
  {
    slug: "laser-face-neck-legs",
    name_en: "Laser Hair Removal — Face, Neck & Legs",
    name_he: "הסרת שיער בלייזר — פנים, צוואר ורגליים",
    name_ar: "إزالة الشعر بالليزر — الوجه والرقبة والساقين",
    duration_min: 55,
    price_range: "₪400–₪700 / session",
  },
].map((v) => ({ ...SHARED, ...v }));

const base = process.env.BASE;
// Remove the original single laser treatment (no appointments reference it).
const delRes = await fetch(base + "/treatments?slug=eq.laser-hair-removal", {
  method: "DELETE",
  headers: H,
});
console.log("deleted original laser-hair-removal:", delRes.status);

const res = await fetch(base + "/treatments", {
  method: "POST",
  headers: H,
  body: JSON.stringify(variants),
});
const j = await res.json();
console.log("insert status:", res.status);
if (Array.isArray(j)) {
  j.forEach((t) => console.log("  •", t.slug, "→", t.name_en, `(${t.duration_min}m)`));
} else {
  console.log("response:", JSON.stringify(j).slice(0, 400));
}
