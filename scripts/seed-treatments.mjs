// One-off: seed placeholder treatments. Run via Node (preserves UTF-8):
//   SR=<service_role> BASE=<rest_url> node scripts/seed-treatments.mjs
const H = {
  apikey: process.env.SR,
  Authorization: "Bearer " + process.env.SR,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

const treatments = [
  {
    slug: "laser-hair-removal",
    name_en: "Laser Hair Removal",
    name_he: "הסרת שיער בלייזר",
    name_ar: "إزالة الشعر بالليزر",
    description:
      "Permanent reduction of unwanted hair using medical-grade laser technology.",
    duration_min: 30,
    price_range: "₪150–₪600 / session",
    ideal_for: "Unwanted hair on face, legs, underarms, or bikini line.",
    contraindications:
      "Pregnancy, recent tanning/sun exposure, active skin infection, or photosensitizing medication.",
    prep_instructions:
      "Shave the treatment area 24 hours before — do NOT shave on the day of the appointment. Avoid sun exposure and tanning beds for 2 weeks before. Do not wax, pluck, or use hair-removal creams for 4 weeks before. Arrive with clean skin: no makeup, lotion, deodorant, or perfume on the area.",
    active: true,
  },
  {
    slug: "facial-brightening",
    name_en: "Facial Brightening",
    name_he: "הבהרת עור הפנים",
    name_ar: "تبييض الوجه",
    description:
      "Brightens and evens skin tone, reducing dullness and mild discoloration.",
    duration_min: 45,
    price_range: "₪300–₪800 / session",
    ideal_for: "Uneven skin tone, dullness, and mild pigmentation.",
    contraindications:
      "Active acne breakout, rosacea flare, recent chemical peel, or pregnancy.",
    prep_instructions:
      "Stop using retinoids, acids (AHA/BHA), and exfoliating scrubs 3 days before. Come with a clean, makeup-free face. Avoid sun exposure for 48 hours before. A gentle moisturizer in the morning is fine.",
    active: true,
  },
  {
    slug: "skin-rejuvenation",
    name_en: "Skin Rejuvenation",
    name_he: "חידוש עור",
    name_ar: "تجديد البشرة",
    description:
      "Stimulates collagen to improve texture, fine lines, and firmness.",
    duration_min: 60,
    price_range: "₪400–₪1,200 / session",
    ideal_for: "Fine lines, enlarged pores, loss of firmness, dull texture.",
    contraindications:
      "Pregnancy, active infection, isotretinoin within 6 months, or recent sunburn.",
    prep_instructions:
      "Avoid sun and self-tanner for 2 weeks before. Stop retinoids 5 days before. Arrive with clean, bare skin and stay hydrated. If you are prone to cold sores, let us know in advance.",
    active: true,
  },
  {
    slug: "acne-scar-treatment",
    name_en: "Acne Scar Treatment",
    name_he: "טיפול בצלקות אקנה",
    name_ar: "علاج آثار حب الشباب",
    description:
      "Reduces the appearance of acne scars and smooths uneven texture.",
    duration_min: 60,
    price_range: "₪500–₪1,500 / session",
    ideal_for: "Rolling, boxcar, or pitted acne scars and uneven texture.",
    contraindications:
      "Active acne, isotretinoin within 6 months, keloid-prone skin, or pregnancy.",
    prep_instructions:
      "Stop retinoids and exfoliants 1 week before. Avoid sun for 2 weeks before. Come with clean, bare skin. Avoid blood-thinning supplements (fish oil, vitamin E) for 3 days before unless prescribed.",
    active: true,
  },
  {
    slug: "tattoo-removal",
    name_en: "Tattoo Removal",
    name_he: "הסרת קעקועים",
    name_ar: "إزالة الوشم",
    description: "Laser breakdown of tattoo ink across multiple sessions.",
    duration_min: 30,
    price_range: "₪250–₪900 / session",
    ideal_for: "Unwanted tattoos; darker inks respond best.",
    contraindications:
      "Pregnancy, recent tan, active infection at the site, or photosensitizing medication.",
    prep_instructions:
      "Keep the tattoo out of the sun for 4 weeks before. Shave the area the day before if hairy. On the day, apply no lotion or makeup to the area. Eat beforehand and stay hydrated.",
    active: true,
  },
  {
    slug: "pigmentation-treatment",
    name_en: "Pigmentation Treatment",
    name_he: "טיפול בכתמי פיגמנטציה",
    name_ar: "علاج التصبغات",
    description: "Targets sun spots, melasma, and dark patches to even tone.",
    duration_min: 30,
    price_range: "₪300–₪900 / session",
    ideal_for: "Sun spots, age spots, freckles, and uneven pigmentation.",
    contraindications:
      "Pregnancy (melasma), active tan, recent peel, or photosensitizing medication.",
    prep_instructions:
      "Strictly avoid sun for 2 weeks before and use SPF daily. Stop retinoids 5 days before. Arrive with clean, product-free skin and no makeup on the treatment area.",
    active: true,
  },
];

const res = await fetch(process.env.BASE + "/treatments", {
  method: "POST",
  headers: H,
  body: JSON.stringify(treatments),
});
const j = await res.json();
console.log("status:", res.status);
if (Array.isArray(j)) {
  console.log("inserted:", j.length);
  j.forEach((t) => console.log("  •", t.slug, "→", t.name_en, "/", t.name_ar));
} else {
  console.log("response:", JSON.stringify(j).slice(0, 400));
}
