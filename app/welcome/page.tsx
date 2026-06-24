import type { Metadata } from "next";
import Image from "next/image";

/**
 * Public marketing landing for the clinic — served at the apex of the
 * customer-facing domain (silkytouchbyhaia.com) via a host rewrite in
 * middleware. No auth: it's a brochure page. Kept self-contained and LTR so it
 * renders identically regardless of the visitor's locale cookie.
 */
export const metadata: Metadata = {
  title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
  description:
    "Silky Touch by Haia — professional laser hair removal, skin rejuvenation and aesthetic treatments in Deir al-Asad. Book your appointment on WhatsApp.",
  openGraph: {
    title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
    description:
      "Professional laser & aesthetic treatments in Deir al-Asad. Book on WhatsApp.",
    type: "website",
  },
};

const WHATSAPP = "972535605685";
const PHONE_DISPLAY = "+972 53 560 5685";
const EMAIL = "Silkytouch.byhaia@gmail.com";

const SERVICES = [
  {
    title: "Laser Hair Removal",
    body: "Safe, effective, long-lasting hair reduction for all skin types using modern laser technology.",
  },
  {
    title: "Skin Rejuvenation",
    body: "Treatments that refresh tone and texture, targeting dullness, fine lines and uneven skin.",
  },
  {
    title: "Acne & Scar Care",
    body: "Tailored sessions to calm active acne and soften the appearance of scarring over time.",
  },
  {
    title: "Pigmentation",
    body: "Reduce sun spots and uneven pigmentation for a clearer, more even complexion.",
  },
  {
    title: "Facials & Skincare",
    body: "Professional facials and skincare guidance personalised to your needs and goals.",
  },
  {
    title: "Consultations",
    body: "Not sure where to start? Book a consultation and we'll build a plan that fits you.",
  },
];

export default function WelcomePage() {
  return (
    <div dir="ltr" className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <Image
              src="/silky-touch-logo.png"
              alt="Silky Touch by Haia logo"
              width={40}
              height={40}
              className="h-10 w-10 rounded-md object-contain"
            />
            <span className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight">
              Silky Touch <span className="text-primary">by Haia</span>
            </span>
          </div>
          <a
            href={`https://wa.me/${WHATSAPP}`}
            className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Book on WhatsApp
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-accent to-background" />
        <div className="mx-auto max-w-5xl px-5 py-20 text-center sm:py-28">
          <p className="mb-3 text-sm font-medium uppercase tracking-widest text-accent-foreground">
            Laser &amp; Aesthetic Clinic · Deir al-Asad
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            Confident skin,
            <br />
            <span className="text-primary">expert care.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Silky Touch by Haia offers professional laser hair removal, skin
            rejuvenation and aesthetic treatments — personalised to you, in a
            warm and welcoming clinic.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`https://wa.me/${WHATSAPP}`}
              className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
            >
              Book your appointment
            </a>
            <a
              href="#services"
              className="rounded-full border border-border px-6 py-3 text-sm font-semibold transition hover:bg-accent"
            >
              View treatments
            </a>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="mx-auto max-w-5xl px-5 py-16 sm:py-20">
        <div className="mb-10 text-center">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold sm:text-3xl">
            Our treatments
          </h2>
          <p className="mt-2 text-muted-foreground">
            Every treatment starts with understanding your skin and your goals.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <div
              key={s.title}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:shadow-md"
            >
              <div className="mb-3 h-1.5 w-10 rounded-full bg-primary/70" />
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {s.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section className="bg-accent/40">
        <div className="mx-auto max-w-3xl px-5 py-16 text-center sm:py-20">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold sm:text-3xl">
            About the clinic
          </h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">
            Run by Haia, Silky Touch is a laser and aesthetics clinic in Deir
            al-Asad dedicated to safe, effective and personalised care. We take
            time to understand your needs and tailor each session — so you feel
            informed, comfortable and confident in your results.
          </p>
        </div>
      </section>

      {/* Contact / footer */}
      <footer id="contact" className="border-t border-border">
        <div className="mx-auto max-w-5xl px-5 py-14">
          <div className="grid gap-10 sm:grid-cols-2">
            <div>
              <div className="flex items-center gap-3">
                <Image
                  src="/silky-touch-logo.png"
                  alt="Silky Touch by Haia logo"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-md object-contain"
                />
                <span className="font-[family-name:var(--font-display)] text-lg font-semibold">
                  Silky Touch <span className="text-primary">by Haia</span>
                </span>
              </div>
              <p className="mt-4 max-w-sm text-sm text-muted-foreground">
                Laser &amp; aesthetic treatments in Deir al-Asad. Book quickly
                and easily over WhatsApp — we&apos;ll help you find the right
                treatment.
              </p>
            </div>
            <div className="text-sm">
              <h3 className="font-[family-name:var(--font-display)] font-semibold">
                Get in touch
              </h3>
              <ul className="mt-4 space-y-2 text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">WhatsApp / Phone:</span>{" "}
                  <a className="hover:text-primary" href={`https://wa.me/${WHATSAPP}`}>
                    {PHONE_DISPLAY}
                  </a>
                </li>
                <li>
                  <span className="font-medium text-foreground">Email:</span>{" "}
                  <a className="hover:text-primary" href={`mailto:${EMAIL}`}>
                    {EMAIL}
                  </a>
                </li>
                <li>
                  <span className="font-medium text-foreground">Location:</span>{" "}
                  Deir al-Asad, Israel
                </li>
                <li>
                  <span className="font-medium text-foreground">Hours:</span>{" "}
                  Sun–Thu, by appointment
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-12 border-t border-border pt-6 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} Silky Touch by Haia · Deir al-Asad ·
            All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
