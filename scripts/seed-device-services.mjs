// Seed the new device-driven services into the `treatments` table.
//
//   node scripts/seed-device-services.mjs            # insert missing + reactivate
//   node scripts/seed-device-services.mjs --refresh  # also overwrite existing rows
//
// Idempotent: by default it INSERTS any service whose slug is missing and SKIPS
// ones that already exist (so it never clobbers prices/text the clinic edited in
// the CRM). Pass --refresh to update existing rows to the content below too.
// Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local.
//
// Reflects the clinic's machines:
//   Venus Versa (IPL + RF), DEKA Schwarzy (TOP FMS muscle stim),
//   DEKA Onda (Coolwaves microwave), Fotona SP Dynamis (Nd:YAG + Er:YAG),
//   Fotona StarWalker MaQX (Q-switched/pico), HydraFacial, Gentlo (RF + plasma).
//
// PRICES are MARKET ESTIMATES (₪) — confirm/adjust them on the Treatments page.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const REFRESH = process.argv.includes("--refresh");

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SERVICES = [
  {
    slug: "body-muscle-toning",
    name_en: "Muscle Toning & Body Sculpting",
    name_he: "עיצוב גוף וחיזוק שרירים",
    name_ar: "نحت الجسم وتقوية العضلات",
    description:
      "Non-invasive body sculpting using TOP FMS magnetic stimulation (DEKA Schwarzy). Induces deep, intense muscle contractions to build and tone muscle and firm the area — no downtime. Best in a course of sessions.",
    duration_min: 30,
    price_range: "₪400–₪900 / session",
    ideal_for:
      "Toning and strengthening the abdomen, buttocks, thighs, arms or calves; defining muscle and firming a 'soft' area without surgery.",
    contraindications:
      "Pregnancy; metal or electronic implants in the treatment area (pacemaker, defibrillator, metal IUD, joint replacements); epilepsy; recent surgery in the area; hernia in the treatment zone; malignancy.",
    prep_instructions:
      "Come hydrated, wear comfortable clothing, and remove metal jewellery/belts from the area. Avoid a heavy meal right before.",
    active: true,
  },
  {
    slug: "fat-reduction",
    name_en: "Non-Invasive Fat Reduction",
    name_he: "הפחתת שומן לא פולשנית",
    name_ar: "تقليل الدهون دون جراحة",
    description:
      "Targeted reduction of localized fat with DEKA Onda Coolwaves microwave technology. Selectively heats and breaks down fat-cell membranes in stubborn deposits while tightening the overlying skin — comfortable, with no surgery and minimal downtime.",
    duration_min: 40,
    price_range: "₪600–₪1,500 / session",
    ideal_for:
      "Stubborn localized fat on the abdomen, flanks/love-handles, hips, inner thighs, knees or under the chin that resists diet and exercise.",
    contraindications:
      "Pregnancy or breastfeeding; metal implants/pacemaker in the area; hernia in the treatment zone; severe circulatory, kidney or liver disease; malignancy; recent surgery in the area. Not a weight-loss treatment for obesity.",
    prep_instructions:
      "Drink plenty of water before and after, and keep hydrating for a few days after each session to help clear the released fat.",
    active: true,
  },
  {
    slug: "cellulite-skin-tightening",
    name_en: "Cellulite & Body Skin Tightening",
    name_he: "טיפול בצלוליט ומיצוק העור",
    name_ar: "علاج السيلوليت وشد الجلد",
    description:
      "Smooths cellulite and tightens loose body skin using DEKA Onda Coolwaves. Stimulates collagen contraction and renewal in the deeper skin for firmer, more even-looking skin — non-invasive, no downtime.",
    duration_min: 30,
    price_range: "₪500–₪1,200 / session",
    ideal_for:
      "Cellulite and dimpling on the thighs, buttocks or abdomen; loose or crepey body skin, including after weight loss or pregnancy.",
    contraindications:
      "Pregnancy or breastfeeding; metal implants/pacemaker in the area; severe circulatory disease; malignancy; recent surgery in the treatment area.",
    prep_instructions:
      "Stay well hydrated before and after. Avoid applying lotions or oils to the area on the day of treatment.",
    active: true,
  },
  {
    slug: "active-acne-treatment",
    name_en: "Acne Treatment",
    name_he: "טיפול באקנה פעיל",
    name_ar: "علاج حب الشباب النشط",
    description:
      "Calms active breakouts using IPL blue/red light (Venus Versa) and/or RF-needle treatment of the sebaceous glands (Gentlo). Targets acne-causing bacteria and oil production to reduce active spots and inflammation. Usually a course of sessions.",
    duration_min: 30,
    price_range: "₪250–₪600 / session",
    ideal_for:
      "Active acne and breakouts, oily or congested skin, and inflamed spots on the face, back or chest.",
    contraindications:
      "Pregnancy; Roaccutane/isotretinoin within the last ~6 months; active herpes or open lesions in the area; photosensitizing medication; recent tan or sun exposure; history of keloid scarring (for RF-needle).",
    prep_instructions:
      "Arrive with clean skin, no make-up. Avoid sun, self-tanner, retinoids and exfoliating acids for ~1 week before. Don't wax or pluck the area beforehand.",
    active: true,
  },
  {
    slug: "rf-microneedling",
    name_en: "RF Microneedling",
    name_he: "מיקרונידלינג RF (רדיו תדר)",
    name_ar: "الوخز الدقيق بالترددات الراديوية (RF)",
    description:
      "Fractional radiofrequency microneedling with the Gentlo platform. Delivers controlled heat into the deeper skin to remodel collagen and elastin — improving texture, pores, fine lines, scars and mild laxity. Suitable for all skin tones, with short downtime.",
    duration_min: 45,
    price_range: "₪500–₪1,200 / session",
    ideal_for:
      "Acne scars, enlarged pores, uneven texture, fine lines, and mild skin laxity on the face or neck.",
    contraindications:
      "Pregnancy; active acne flare, infection or open lesions in the area; Roaccutane/isotretinoin within ~6 months; history of keloid/hypertrophic scarring; metal implants or pacemaker; blood thinners (clinician to confirm).",
    prep_instructions:
      "No retinoids, acids, sun or self-tanner for ~1 week before. Arrive with clean, product-free skin. Numbing cream is applied before treatment; plan for 1–3 days of redness afterwards.",
    active: true,
  },
  {
    slug: "hydrafacial",
    name_en: "HydraFacial",
    name_he: "טיפול פנים הידרהפיישל",
    name_ar: "هيدرافيشل (تنظيف وترطيب البشرة)",
    description:
      "A multi-step hydradermabrasion facial that cleanses, gently exfoliates, extracts impurities and infuses the skin with hydrating serums and antioxidants. Leaves skin clean, plump and glowing — no downtime, suitable for all skin types.",
    duration_min: 45,
    price_range: "₪350–₪700 / session",
    ideal_for:
      "Dull, dehydrated or congested skin, blackheads and clogged pores, and an instant healthy glow before an event.",
    contraindications:
      "Active, inflamed acne or rosacea flare; sunburn; open wounds or active herpes in the area; known allergy to treatment serums.",
    prep_instructions:
      "Come with no make-up if possible. Avoid strong exfoliating acids or retinoids and sun exposure for a couple of days before.",
    active: true,
  },
  {
    slug: "fotona-4d-facelift",
    name_en: "Fotona 4D Laser Facelift",
    name_he: "מתיחת פנים בלייזר Fotona 4D",
    name_ar: "شد الوجه بالليزر Fotona 4D",
    description:
      "A non-invasive laser facelift using the Fotona SP Dynamis Nd:YAG + Er:YAG laser. Tightens and lifts skin from both inside the mouth and the surface across four modes, boosting collagen for firmer contours and smoother skin — no injections, no surgery.",
    duration_min: 60,
    price_range: "₪700–₪1,800 / session",
    ideal_for:
      "Early sagging and loss of firmness, jowls and nasolabial folds, fine lines, and overall facial tightening without surgery.",
    contraindications:
      "Pregnancy; active infection, herpes or open lesions in the area; photosensitizing medication; Roaccutane within ~6 months; recent tan; gold threads or permanent fillers (clinician to confirm).",
    prep_instructions:
      "Avoid sun, self-tanner, retinoids and acids for ~1 week before. Arrive with clean skin, no make-up. Mild redness or warmth for a few hours afterwards is normal.",
    active: true,
  },
  {
    slug: "stretch-mark-treatment",
    name_en: "Stretch Mark Reduction",
    name_he: "טיפול בסימני מתיחה",
    name_ar: "علاج علامات التمدد",
    description:
      "Improves the look of stretch marks with RF microneedling (Gentlo) and/or Onda skin tightening — remodeling collagen to soften the depth, texture and colour of marks. A course of sessions gives the best results.",
    duration_min: 30,
    price_range: "₪400–₪900 / session",
    ideal_for:
      "Stretch marks on the abdomen, hips, thighs, breasts or arms from pregnancy, growth spurts or weight change.",
    contraindications:
      "Pregnancy; active infection or open skin in the area; history of keloid scarring; Roaccutane within ~6 months; metal implants/pacemaker (for RF).",
    prep_instructions:
      "Avoid sun and self-tanner on the area for ~1 week before. Keep the skin clean and moisturised in the days leading up; expect short-lived redness after.",
    active: true,
  },
  {
    slug: "feminine-rejuvenation",
    name_en: "Feminine Rejuvenation",
    name_he: "התחדשות נשית (אינטימי)",
    name_ar: "التجديد النسائي (الحميمي)",
    description:
      "A gentle, non-surgical intimate treatment using Gentlo RF energy to warm and remodel tissue — supporting comfort, tone and confidence. Performed privately by trained staff; a course of sessions is usual. A clinician confirms suitability first.",
    duration_min: 30,
    price_range: "₪800–₪2,000 / session",
    ideal_for:
      "Vaginal laxity, dryness or discomfort, and mild stress urinary incontinence — often after childbirth or around menopause.",
    contraindications:
      "Pregnancy; active urinary or vaginal infection; unexplained bleeding; current menstruation; pelvic malignancy; IUD or metal implant (clinician to confirm). Always assessed by a clinician first.",
    prep_instructions:
      "Schedule outside your period. Attend any pre-treatment check-up; the clinic will share specific preparation when you book.",
    active: true,
  },
  {
    slug: "anti-snoring-nightlase",
    name_en: "Anti-Snoring Treatment (NightLase)",
    name_he: "טיפול בנחירות NightLase",
    name_ar: "علاج الشخير (NightLase)",
    description:
      "Fotona NightLase is a gentle, non-invasive laser treatment that warms the tissue at the back of the throat to tighten it, reducing snoring and improving sleep quality. No anaesthetic and no downtime; a short course gives the best effect.",
    duration_min: 45,
    price_range: "₪700–₪1,500 / session",
    ideal_for:
      "Habitual snoring and light or mild sleep-disordered breathing, for people wanting a non-surgical, device-free option.",
    contraindications:
      "Pregnancy; diagnosed moderate–severe obstructive sleep apnea (needs medical management first); active infection or lesions in the mouth/throat; photosensitizing medication. A clinician confirms suitability.",
    prep_instructions:
      "No special prep needed. Avoid a heavy meal right before. A clinician will review your sleep/snoring history at the first visit.",
    active: true,
  },
];

// Slugs that already exist but were inactive — the new machines now support them.
const REACTIVATE = ["tattoo-removal", "acne-scar-treatment"];

let inserted = 0;
let updated = 0;
let skipped = 0;

for (const svc of SERVICES) {
  const { data: existing, error: selErr } = await admin
    .from("treatments")
    .select("id")
    .eq("slug", svc.slug)
    .maybeSingle();
  if (selErr) {
    console.error(`  ✗ ${svc.slug}: lookup failed — ${selErr.message}`);
    continue;
  }

  if (existing && !REFRESH) {
    console.log(`  • ${svc.slug}: already exists — skipped`);
    skipped++;
    continue;
  }

  if (existing) {
    const { error } = await admin.from("treatments").update(svc).eq("id", existing.id);
    if (error) {
      console.error(`  ✗ ${svc.slug}: update failed — ${error.message}`);
      continue;
    }
    console.log(`  ↻ ${svc.slug}: refreshed`);
    updated++;
  } else {
    const { error } = await admin.from("treatments").insert(svc);
    if (error) {
      console.error(`  ✗ ${svc.slug}: insert failed — ${error.message}`);
      continue;
    }
    console.log(`  ✓ ${svc.slug}: added — "${svc.name_en}"`);
    inserted++;
  }
}

// Reactivate existing treatments these machines now enable.
const { data: reEx } = await admin
  .from("treatments")
  .select("slug")
  .in("slug", REACTIVATE);
const present = new Set((reEx ?? []).map((r) => r.slug));
const toReactivate = REACTIVATE.filter((s) => present.has(s));
if (toReactivate.length) {
  const { error } = await admin
    .from("treatments")
    .update({ active: true })
    .in("slug", toReactivate);
  if (error) console.error(`  ✗ reactivate failed — ${error.message}`);
  else console.log(`  ✓ reactivated: ${toReactivate.join(", ")}`);
}

console.log(
  `\nDone. Added ${inserted}, refreshed ${updated}, skipped ${skipped}. Prices are ESTIMATES — confirm them on the Treatments page.\n`,
);
