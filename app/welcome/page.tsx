import type { Metadata } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";

/**
 * Public marketing landing for the clinic — served at the apex of the
 * customer-facing domain (silkytouchbyhaia.com) via a host rewrite in
 * middleware. No auth. Self-contained, LTR, with its own type + styles so it
 * renders identically regardless of the visitor's locale cookie.
 *
 * Design: "Silk & Light" — deep aubergine luxury, Cormorant Garamond display,
 * Jost body, a silk-sheen sweep as the signature element.
 */

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-silk-display",
  display: "swap",
});
const body = Jost({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-silk-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
  description:
    "Personalised laser and skincare treatments by Haia in Deir al-Asad — gentle, expert, and tailored to your skin. Book in a WhatsApp message.",
  openGraph: {
    title: "Silky Touch by Haia — Laser & Aesthetic Clinic",
    description:
      "Personalised laser & skincare treatments in Deir al-Asad. Book on WhatsApp.",
    type: "website",
  },
};

const WHATSAPP = "972535605685";
const PHONE_DISPLAY = "+972 53 560 5685";
const EMAIL = "Silkytouch.byhaia@gmail.com";

const TREATMENTS = [
  ["Laser Hair Removal", "Lasting, comfortable hair reduction, tuned to your skin tone and type."],
  ["Skin Rejuvenation", "Renew tone and texture for a fresh, even, healthy-looking glow."],
  ["Acne & Scar Care", "Calm active breakouts and gradually soften the marks they leave behind."],
  ["Pigmentation", "Fade sun spots and uneven patches for a clearer, more uniform complexion."],
  ["Facials & Skincare", "Professional facials and a simple routine built around your skin."],
  ["Consultation", "New to treatments? We'll plan the right first step together — no pressure."],
];

const CSS = `
.silk {
  --porcelain: #FAF4F1;
  --ink: #34222D;
  --mauve: #7E5A70;
  --plum-900: #25132240;
  --champagne: #C7A06A;
  --blush: #E9C9C2;
  --silk: #F3DED9;
  --hair-light: rgba(199,160,106,.34);
  font-family: var(--font-silk-body), system-ui, sans-serif;
  color: var(--ink);
  background: var(--porcelain);
  font-weight: 300;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
.silk *, .silk *::before, .silk *::after { box-sizing: border-box; }
.silk a { color: inherit; text-decoration: none; }
.silk .wrap { width: 100%; max-width: 1100px; margin: 0 auto; padding-inline: 28px; }
.silk .serif { font-family: var(--font-silk-display), Georgia, serif; }
.silk .eyebrow {
  font-size: 12px; letter-spacing: .26em; text-transform: uppercase;
  font-weight: 400; color: var(--mauve);
}

/* ---- header ---- */
.silk-head { position: absolute; inset: 0 0 auto 0; z-index: 5; }
.silk-head .wrap { display: flex; align-items: center; justify-content: space-between; padding-block: 26px; }
.silk-mark { display: flex; align-items: baseline; gap: .5ch; font-family: var(--font-silk-display), serif; font-size: 22px; letter-spacing: .02em; color: var(--silk); }
.silk-mark b { font-weight: 500; }
.silk-mark span { font-size: 14px; color: var(--blush); font-weight: 300; letter-spacing: .1em; }
.silk-cta {
  font-size: 13px; letter-spacing: .04em; padding: 11px 20px; border-radius: 999px;
  border: 1px solid rgba(233,201,194,.4); color: var(--silk); transition: background .25s, color .25s;
}
.silk-cta:hover { background: var(--silk); color: #2A1525; }

/* ---- hero ---- */
.silk-hero {
  position: relative; overflow: hidden;
  background: radial-gradient(120% 90% at 78% 12%, #4A2740 0%, #341C30 42%, #25131F 100%);
  color: var(--silk); padding: 168px 0 120px;
}
.silk-hero::before, .silk-hero::after {
  content: ""; position: absolute; border-radius: 50%; filter: blur(60px); opacity: .5; pointer-events: none;
}
.silk-hero::before { width: 420px; height: 420px; right: -80px; top: -60px; background: radial-gradient(circle, rgba(199,160,106,.55), transparent 70%); }
.silk-hero::after  { width: 360px; height: 360px; left: -120px; bottom: -120px; background: radial-gradient(circle, rgba(233,201,194,.4), transparent 70%); }
.silk-hero .wrap { position: relative; z-index: 2; }
.silk-hero .eyebrow { color: var(--blush); }
.silk-hero h1 {
  margin: 20px 0 0; font-family: var(--font-silk-display), serif; font-weight: 300;
  font-size: clamp(46px, 9vw, 104px); line-height: .98; letter-spacing: -.01em;
  max-width: 14ch;
}
.silk-hero h1 em { font-style: italic; }
.sheen {
  background: linear-gradient(100deg, var(--silk) 0%, var(--silk) 38%, #E7C99A 47%, #FBEFD6 50%, #E7C99A 53%, var(--silk) 62%, var(--silk) 100%);
  background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: sheen 7.5s ease-in-out infinite;
}
@keyframes sheen { 0%,100% { background-position: 130% 0; } 50% { background-position: -30% 0; } }
.silk-hero p.lead { margin: 30px 0 0; max-width: 46ch; font-size: clamp(16px, 2vw, 19px); color: #E8D6DA; font-weight: 300; }
.silk-actions { margin-top: 40px; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; }
.btn {
  display: inline-flex; align-items: center; gap: .6ch; font-size: 14px; letter-spacing: .03em;
  padding: 15px 28px; border-radius: 999px; transition: transform .2s, background .25s, color .25s, border-color .25s;
}
.btn-primary { background: linear-gradient(120deg, #D8B47C, #C7A06A); color: #2A1525; font-weight: 500; }
.btn-primary:hover { transform: translateY(-2px); }
.btn-ghost { border: 1px solid rgba(233,201,194,.45); color: var(--silk); }
.btn-ghost:hover { border-color: var(--silk); }

/* ---- treatments ---- */
.silk-treat { padding: 110px 0; }
.silk-treat .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 26px; }
.silk-treat h2 { font-family: var(--font-silk-display), serif; font-weight: 300; font-size: clamp(32px, 5vw, 50px); margin: 8px 0 0; color: var(--ink); }
.silk-treat .head p { max-width: 30ch; color: var(--mauve); font-size: 15px; }
.silk-list { border-top: 1px solid var(--hair-light); }
.silk-row {
  display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.4fr) auto; gap: 24px; align-items: baseline;
  padding: 26px 4px; border-bottom: 1px solid var(--hair-light); transition: padding-left .3s;
}
.silk-row:hover { padding-left: 14px; }
.silk-row .name { font-family: var(--font-silk-display), serif; font-size: clamp(22px, 3vw, 29px); font-weight: 400; color: var(--ink); transition: color .25s; }
.silk-row:hover .name { color: #9C6F36; }
.silk-row .desc { color: var(--mauve); font-size: 15px; line-height: 1.55; }
.silk-row .go { font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: var(--champagne); opacity: 0; transition: opacity .25s; white-space: nowrap; }
.silk-row:hover .go { opacity: 1; }

/* ---- about ---- */
.silk-about { background: linear-gradient(135deg, #2C162600, #3A1E33); color: var(--silk); padding: 104px 0; }
.silk-about .inner { max-width: 760px; }
.silk-about .eyebrow { color: var(--blush); }
.silk-about p { font-family: var(--font-silk-display), serif; font-weight: 300; font-size: clamp(24px, 3.6vw, 38px); line-height: 1.32; margin: 18px 0 0; }
.silk-about p em { font-style: italic; color: var(--blush); }

/* ---- visit / footer ---- */
.silk-foot { padding: 100px 0 56px; }
.silk-foot .grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 56px; align-items: start; }
.silk-foot h2 { font-family: var(--font-silk-display), serif; font-weight: 300; font-size: clamp(34px, 5.4vw, 58px); line-height: 1.04; margin: 10px 0 26px; color: var(--ink); }
.silk-foot .btn-primary { background: linear-gradient(120deg, #3A1E33, #2A1525); color: var(--silk); }
.silk-contact { font-size: 15px; }
.silk-contact dt { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: var(--champagne); margin-top: 20px; }
.silk-contact dd { margin: 4px 0 0; color: var(--ink); }
.silk-contact dd a:hover { color: #9C6F36; }
.silk-legal { margin-top: 64px; padding-top: 22px; border-top: 1px solid var(--hair-light); font-size: 12.5px; color: var(--mauve); letter-spacing: .02em; display:flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }

.silk a:focus-visible, .silk button:focus-visible { outline: 2px solid var(--champagne); outline-offset: 3px; border-radius: 6px; }

@media (max-width: 760px) {
  .silk-hero { padding: 138px 0 90px; }
  .silk-head .silk-cta { display: none; }
  .silk-treat .head { flex-direction: column; align-items: flex-start; }
  .silk-row { grid-template-columns: 1fr; gap: 8px; }
  .silk-row .go { display: none; }
  .silk-foot .grid { grid-template-columns: 1fr; gap: 40px; }
}
@media (prefers-reduced-motion: reduce) {
  .sheen { animation: none; background-position: 0 0; }
  .btn:hover { transform: none; }
}
`;

export default function WelcomePage() {
  const year = new Date().getFullYear();
  return (
    <div dir="ltr" className={`silk ${display.variable} ${body.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <header className="silk-head">
        <div className="wrap">
          <a className="silk-mark" href="#top" aria-label="Silky Touch by Haia">
            <b>Silky Touch</b> <span>by Haia</span>
          </a>
          <a className="silk-cta" href={`https://wa.me/${WHATSAPP}`}>
            Book on WhatsApp
          </a>
        </div>
      </header>

      <section className="silk-hero" id="top">
        <div className="wrap">
          <p className="eyebrow">Laser &amp; Aesthetic Clinic — Deir al-Asad</p>
          <h1 className="serif">
            Skin, refined to a<br />
            <em className="sheen">silk</em> finish.
          </h1>
          <p className="lead">
            Personalised laser and skincare treatments by Haia — gentle, expert,
            and tailored to your skin. Booking takes a single message.
          </p>
          <div className="silk-actions">
            <a className="btn btn-primary" href={`https://wa.me/${WHATSAPP}`}>
              Book on WhatsApp
            </a>
            <a className="btn btn-ghost" href="#treatments">
              See treatments
            </a>
          </div>
        </div>
      </section>

      <section className="silk-treat" id="treatments">
        <div className="wrap">
          <div className="head">
            <div>
              <p className="eyebrow">What we do</p>
              <h2 className="serif">Treatments</h2>
            </div>
            <p>Every treatment starts by understanding your skin and what you want from it.</p>
          </div>
          <div className="silk-list">
            {TREATMENTS.map(([name, desc]) => (
              <a className="silk-row" key={name} href={`https://wa.me/${WHATSAPP}`}>
                <span className="name serif">{name}</span>
                <span className="desc">{desc}</span>
                <span className="go">Book →</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="silk-about">
        <div className="wrap">
          <div className="inner">
            <p className="eyebrow">The clinic</p>
            <p className="serif">
              Silky Touch is Haia&apos;s clinic in Deir al-Asad — a calm space
              for laser and aesthetic care. Every visit begins by listening, so
              you always feel <em>informed, comfortable, and confident</em> in
              where your skin is headed.
            </p>
          </div>
        </div>
      </section>

      <footer className="silk-foot" id="contact">
        <div className="wrap">
          <div className="grid">
            <div>
              <p className="eyebrow">Visit us</p>
              <h2 className="serif">Ready when you are.</h2>
              <a className="btn btn-primary" href={`https://wa.me/${WHATSAPP}`}>
                Book on WhatsApp
              </a>
            </div>
            <dl className="silk-contact">
              <dt>WhatsApp &amp; Phone</dt>
              <dd>
                <a href={`https://wa.me/${WHATSAPP}`}>{PHONE_DISPLAY}</a>
              </dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              </dd>
              <dt>Location</dt>
              <dd>Deir al-Asad, Israel</dd>
              <dt>Hours</dt>
              <dd>Sunday – Thursday, by appointment</dd>
            </dl>
          </div>
          <div className="silk-legal">
            <span>© {year} Silky Touch by Haia</span>
            <span>Laser &amp; Aesthetic Clinic · Deir al-Asad</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
