// Adds AGAIN PRO device-supported treatments not already in the catalog.
// Non-destructive (idempotent: removes same-slug rows first, then inserts).
//   SR=<service_role> BASE=<rest_url> node scripts/add-device-treatments.mjs
const H = {
  apikey: process.env.SR,
  Authorization: "Bearer " + process.env.SR,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

const items = [
  {
    slug: "vascular-leg-veins",
    name_en: "Vascular & Leg Vein Treatment",
    name_he: "טיפול בכלי דם ובוורידים ברגליים",
    name_ar: "علاج الأوعية الدموية ودوالي الساقين",
    description:
      "Targets visible facial vessels, spider veins and small leg veins using the Nd:YAG laser.",
    duration_min: 30,
    price_range: "₪400–₪900 / session",
    ideal_for: "Facial redness/vessels, spider veins, and small leg veins.",
    contraindications:
      "Pregnancy, recent tanning/sun exposure, active infection, photosensitizing medication, or large/deep varicose veins (needs a specialist).",
    prep_instructions:
      "Avoid sun and self-tanner for 2 weeks before. Don't apply lotion or makeup to the area on the day. Wear loose clothing for leg treatments, and stay hydrated.",
    active: true,
  },
  {
    slug: "ingrown-hairs-pfb",
    name_en: "Ingrown Hair Treatment (PFB)",
    name_he: "טיפול בשערות חודרניות (PFB)",
    name_ar: "علاج الشعر الناشب (PFB)",
    description:
      "Laser treatment for razor bumps and ingrown hairs (pseudofolliculitis barbae), common on the beard, neck and bikini area.",
    duration_min: 20,
    price_range: "₪150–₪400 / session",
    ideal_for: "Razor bumps, ingrown hairs, and irritation in the beard, neck or bikini area.",
    contraindications:
      "Pregnancy, recent tanning/sun exposure, active skin infection, or photosensitizing medication.",
    prep_instructions:
      "Do NOT shave on the day of treatment. Avoid sun for 2 weeks before. Arrive with clean skin — no lotion or makeup on the area.",
    active: true,
  },
  {
    slug: "nail-fungus",
    name_en: "Nail Fungus Treatment (Onychomycosis)",
    name_he: "טיפול בפטרת ציפורניים",
    name_ar: "علاج فطريات الأظافر",
    description:
      "Laser treatment that targets the fungus under the nail to help restore clearer, healthier nails.",
    duration_min: 20,
    price_range: "₪250–₪500 / session",
    ideal_for: "Discolored, thickened or brittle nails caused by fungal infection.",
    contraindications:
      "Pregnancy, photosensitizing medication, or an active infection in the surrounding skin.",
    prep_instructions:
      "Remove all nail polish and trim the nails before your appointment. Clean and dry the hands/feet. Bring open-toe footwear for toenail treatments.",
    active: true,
  },
  {
    slug: "wart-removal",
    name_en: "Wart Removal",
    name_he: "הסרת יבלות",
    name_ar: "إزالة الثآليل",
    description: "Laser treatment to remove warts (verrucae) on the skin.",
    duration_min: 15,
    price_range: "₪150–₪400 / session",
    ideal_for: "Common warts and verrucae on the hands, feet or body.",
    contraindications:
      "Pregnancy, active infection, photosensitizing medication; facial or genital warts may need a specialist referral.",
    prep_instructions:
      "Don't apply creams or cover the wart on the day. Avoid sun on the area for 2 weeks before. Trim surrounding skin/nails if relevant.",
    active: true,
  },
];

const base = process.env.BASE;
const slugs = items.map((i) => `"${i.slug}"`).join(",");
await fetch(`${base}/treatments?slug=in.(${slugs})`, { method: "DELETE", headers: H });

const res = await fetch(`${base}/treatments`, {
  method: "POST",
  headers: H,
  body: JSON.stringify(items),
});
const j = await res.json();
console.log("status:", res.status);
if (Array.isArray(j)) j.forEach((t) => console.log("  •", t.slug, "→", t.name_en));
else console.log("response:", JSON.stringify(j).slice(0, 400));

const all = await fetch(`${base}/treatments?select=slug&active=eq.true`, { headers: H }).then((r) => r.json());
console.log("total active treatments now:", all.length);
