import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import { CSS } from "./styles";

/**
 * Public marketing landing for the clinic — served at the apex of the
 * customer-facing domain (silkytouchbyhaia.com) via a host rewrite in
 * middleware. No auth. Self-contained, LTR, with its own type + scoped styles.
 *
 * Design: clean light SaaS style (à la shelf.nu) — white, generous whitespace,
 * geometric sans, a single rose accent, centered hero with a WhatsApp-booking
 * mockup, value strip, treatment cards, FAQ, and a closing CTA.
 */

const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-lp-display",
  display: "swap",
});
const body = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-lp-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://silkytouchbyhaia.com"),
  title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
  description:
    "Personalised laser and skincare treatments in Deir al-Asad. Book in a single WhatsApp message — our assistant helps you pick a time in seconds.",
  openGraph: {
    title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
    description: "Personalised laser & skincare treatments in Deir al-Asad. Book on WhatsApp.",
    url: "https://silkytouchbyhaia.com",
    siteName: "Silky Touch by Haia",
    type: "website",
    images: [
      { url: "/og.png", width: 1200, height: 630, alt: "Silky Touch by Haia — Laser & Aesthetic Clinic" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
    description: "Personalised laser & skincare treatments in Deir al-Asad. Book on WhatsApp.",
    images: ["/og.png"],
  },
  alternates: {
    canonical: "/",
    languages: { en: "/", ar: "/ar" },
  },
};

const WHATSAPP = "972529339624";
const PHONE_DISPLAY = "+972 52 933 9624";
const EMAIL = "Silkytouch.byhaia@gmail.com";
const WA = `https://wa.me/${WHATSAPP}`;

const VALUES = [
  ["Personalised plans", "Every treatment is tailored to your skin and your goals."],
  ["Gentle & safe", "Modern lasers, tuned to a range of skin tones and types."],
  ["Book in seconds", "Just message on WhatsApp — no forms, no waiting on hold."],
];

const TREATMENTS = [
  ["Laser Hair Removal", "Lasting, comfortable hair reduction across face and body."],
  ["Skin Rejuvenation", "Renew tone and texture for a fresh, even glow."],
  ["Acne & Scar Care", "Calm breakouts and soften the marks they leave behind."],
  ["Pigmentation", "Fade sun spots and uneven patches for clearer skin."],
  ["Facials & Skincare", "Professional facials and a simple routine that fits you."],
  ["Consultation", "New to treatments? We'll plan the right first step together."],
];

const FAQ = [
  ["Is laser hair removal safe?", "Yes. We use modern lasers and adjust the settings to your skin tone and type, always starting with a consultation."],
  ["Does it hurt?", "Most people feel a light, quick snap. We keep every session as comfortable as possible."],
  ["How many sessions will I need?", "It depends on the area and your skin. You'll get a realistic plan at your first visit — no surprises."],
  ["What can you treat?", "Laser hair removal for face and body, plus skin rejuvenation, pigmentation, and acne & scar care."],
  ["How do I book?", "Message us on WhatsApp. Our assistant helps you choose a time in about a minute."],
];

export default function WelcomePage() {
  const year = new Date().getFullYear();
  return (
    <div dir="ltr" className={`lp ${display.variable} ${body.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* nav */}
      <nav className="lp-nav">
        <div className="wrap">
          <a className="lp-brand" href="#top">Silky&nbsp;Touch <i>by Haia</i></a>
          <div className="lp-links">
            <a href="#treatments">Treatments</a>
            <a href="#about">About</a>
            <a href="#faq">FAQ</a>
            <a href="#contact">Contact</a>
          </div>
          <div className="lp-nav-cta">
            <a className="lp-lang" href="/ar" lang="ar" hrefLang="ar">العربية</a>
            <a className="btn btn-primary lp-nav-book" href={WA}>Book on WhatsApp</a>
          </div>
        </div>
      </nav>

      {/* hero */}
      <header className="lp-hero" id="top">
        <div className="wrap">
          <span className="eyebrow">Laser &amp; Aesthetic Clinic · Deir al-Asad</span>
          <h1 className="dsp">Smoother, more confident skin — <i>booked in a message.</i></h1>
          <p className="sub">
            Personalised laser and skincare treatments by Haia. Tell us what you&apos;re
            after on WhatsApp, and our assistant finds you a time in under a minute.
          </p>
          <div className="lp-actions">
            <a className="btn btn-primary" href={WA}>Book on WhatsApp</a>
            <a className="btn btn-ghost" href="#treatments">See treatments</a>
          </div>
          <div className="lp-trust">
            <span><i className="dot" /> Personalised care</span>
            <span><i className="dot" /> Safe for all skin types</span>
            <span><i className="dot" /> By appointment</span>
          </div>

          {/* whatsapp booking mock */}
          <div className="lp-chat" aria-hidden="true">
            <div className="top">
              <div className="av">S</div>
              <div>
                <div className="who">Silky Touch by Haia</div>
                <div className="stat">online</div>
              </div>
            </div>
            <div className="body">
              <div className="bub out">Hi! I&apos;d like laser hair removal 🙂<span className="t">17:02</span></div>
              <div className="bub in">Welcome to Silky Touch! I can book that in. Do mornings or evenings suit you better?<span className="t">17:02</span></div>
              <div className="bub out">Evenings<span className="t">17:03</span></div>
              <div className="bub in">Perfect — Wednesday at 17:00 is open. Shall I confirm it for you? ✅<span className="t">17:03</span></div>
            </div>
          </div>
        </div>
      </header>

      {/* values */}
      <section className="lp-sec">
        <div className="wrap">
          <div className="lp-values">
            {VALUES.map(([t, d]) => (
              <div className="lp-val" key={t}>
                <div className="ic" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                </div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* treatments */}
      <section className="lp-sec alt" id="treatments">
        <div className="wrap">
          <div className="lp-head">
            <span className="eyebrow">What we do</span>
            <h2 className="dsp">Treatments for real, lasting results</h2>
            <p>Every treatment starts by understanding your skin and what you want from it.</p>
          </div>
          <div className="lp-grid">
            {TREATMENTS.map(([t, d]) => (
              <a className="lp-card" key={t} href={WA}>
                <h3>{t}</h3>
                <p>{d}</p>
                <span className="go">Book on WhatsApp →</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* about */}
      <section className="lp-sec lp-about" id="about">
        <div className="wrap">
          <div className="inner">
            <span className="eyebrow">From the clinic</span>
            <blockquote>
              &ldquo;I built Silky Touch to be a calm, welcoming place for laser and
              aesthetic care — where every plan is tailored, and you always feel{" "}
              <i>informed, comfortable, and confident.</i>&rdquo;
            </blockquote>
            <div className="sig">Haia<span>Founder, Silky Touch · Deir al-Asad</span></div>
          </div>
        </div>
      </section>

      {/* faq */}
      <section className="lp-sec alt" id="faq">
        <div className="wrap">
          <div className="lp-head">
            <span className="eyebrow">Good to know</span>
            <h2 className="dsp">Questions, answered</h2>
          </div>
          <div className="lp-faq-list">
            {FAQ.map(([q, a]) => (
              <details className="lp-faq" key={q}>
                <summary>{q}<span className="plus" aria-hidden="true">+</span></summary>
                <div className="ans">{a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="lp-cta">
        <div className="wrap">
          <div className="box">
            <h2 className="dsp">Ready for smoother skin?</h2>
            <p>Message us on WhatsApp and book your first session today. We&apos;ll help you find the right treatment.</p>
            <a className="btn btn-primary" href={WA}>Book on WhatsApp</a>
          </div>
        </div>
      </section>

      {/* footer */}
      <footer className="lp-foot" id="contact">
        <div className="wrap">
          <div className="grid">
            <div>
              <div className="lp-brand">Silky&nbsp;Touch <i>by Haia</i></div>
              <p className="tag">Laser &amp; aesthetic treatments in Deir al-Asad. Book quickly and easily over WhatsApp.</p>
            </div>
            <div>
              <h4>Contact</h4>
              <ul>
                <li><a href={WA}>WhatsApp · {PHONE_DISPLAY}</a></li>
                <li><a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
              </ul>
            </div>
            <div>
              <h4>Visit</h4>
              <ul>
                <li>Deir al-Asad, Israel</li>
                <li>Sunday – Thursday</li>
                <li>By appointment</li>
              </ul>
            </div>
          </div>
          <div className="legal">
            © {year} Silky Touch by Haia — עומר דבאח היא · Laser &amp; Aesthetic Clinic · Deir al-Asad, Israel
            {" · "}
            <a href="https://app.silkytouchbyhaia.com" style={{ color: "var(--rose)", textDecoration: "underline" }}>Staff login</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
