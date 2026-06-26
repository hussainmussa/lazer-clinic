import type { Metadata } from "next";
import { Noto_Sans_Arabic } from "next/font/google";
import { CSS } from "../styles";

/**
 * Arabic (RTL) marketing landing — served at silkytouchbyhaia.com/ar via the
 * marketing host rewrite in middleware. Mirrors the English `/welcome` page
 * (shared CSS in ../styles), translated into clear Arabic addressed in the
 * masculine, right-to-left, set in Noto Sans Arabic.
 */

const display = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["600", "700", "800"],
  variable: "--font-lp-display",
  display: "swap",
});
const body = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "700"],
  variable: "--font-lp-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://silkytouchbyhaia.com"),
  title: "سيلكي تاتش مع هيا · عيادة ليزر وتجميل",
  description:
    "علاجات ليزر وعناية بالبشرة مخصّصة في دير الأسد. احجز عبر رسالة واتساب واحدة، ومساعدنا الذكي يجد لك موعدًا خلال ثوانٍ.",
  openGraph: {
    title: "سيلكي تاتش مع هيا · عيادة ليزر وتجميل",
    description: "علاجات ليزر وعناية بالبشرة مخصّصة في دير الأسد. احجز عبر واتساب.",
    url: "https://silkytouchbyhaia.com/ar",
    siteName: "Silky Touch by Haia",
    locale: "ar_AR",
    type: "website",
    images: [
      { url: "/og.png", width: 1200, height: 630, alt: "سيلكي تاتش مع هيا · عيادة ليزر وتجميل" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "سيلكي تاتش مع هيا · عيادة ليزر وتجميل",
    description: "علاجات ليزر وعناية بالبشرة مخصّصة في دير الأسد. احجز عبر واتساب.",
    images: ["/og.png"],
  },
  alternates: {
    canonical: "/ar",
    languages: { en: "/", ar: "/ar" },
  },
};

const WHATSAPP = "972529339624";
const PHONE_DISPLAY = "+972 52 933 9624";
const EMAIL = "Silkytouch.byhaia@gmail.com";
const WA = `https://wa.me/${WHATSAPP}`;

const VALUES: [string, string][] = [
  ["خطط مخصّصة", "كل علاج مصمّم خصيصًا حسب بشرتك وأهدافك."],
  ["لطيف وآمن", "أجهزة ليزر حديثة تناسب مختلف أنواع ودرجات البشرة."],
  ["حجز بثوانٍ", "راسلنا على واتساب فقط، بدون استمارات أو انتظار."],
];

const TREATMENTS: [string, string][] = [
  ["إزالة الشعر بالليزر", "تقليل دائم ومريح للشعر في الوجه والجسم."],
  ["تجديد البشرة", "إعادة النضارة والملمس لإطلالة موحّدة ومشرقة."],
  ["علاج حب الشباب والندبات", "تهدئة الحبوب وتخفيف الآثار التي تتركها."],
  ["علاج التصبّغات", "تفتيح البقع الداكنة وتوحيد لون البشرة."],
  ["تنظيف وعناية بالبشرة", "جلسات تنظيف احترافية وروتين بسيط يناسبك."],
  ["استشارة", "جديد على العلاجات؟ نخطّط معك للخطوة الأولى الصحيحة."],
];

const FAQ: [string, string][] = [
  [
    "هل إزالة الشعر بالليزر آمنة؟",
    "نعم. نستخدم أجهزة ليزر حديثة ونضبط الإعدادات حسب لون ونوع بشرتك، ونبدأ دائمًا باستشارة.",
  ],
  [
    "هل العلاج مؤلم؟",
    "معظم الناس يشعرون بوخزة خفيفة وسريعة فقط. نحرص على أن تكون كل جلسة مريحة قدر الإمكان.",
  ],
  [
    "كم جلسة سأحتاج؟",
    "يعتمد ذلك على المنطقة ونوع بشرتك. ستحصل على خطة واقعية في زيارتك الأولى، بدون مفاجآت.",
  ],
  [
    "ما الذي يمكنكم علاجه؟",
    "إزالة الشعر بالليزر للوجه والجسم، إضافةً إلى تجديد البشرة والتصبّغات وعلاج حب الشباب والندبات.",
  ],
  [
    "كيف أحجز؟",
    "راسلنا على واتساب. مساعدنا يساعدك على اختيار موعد خلال دقيقة تقريبًا.",
  ],
];

export default function WelcomePageAr() {
  const year = new Date().getFullYear();
  return (
    <div dir="rtl" lang="ar" className={`lp ${display.variable} ${body.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* nav */}
      <nav className="lp-nav">
        <div className="wrap">
          <a className="lp-brand" href="#top">Silky&nbsp;Touch <i>مع هيا</i></a>
          <div className="lp-links">
            <a href="#treatments">العلاجات</a>
            <a href="#about">عن العيادة</a>
            <a href="#faq">أسئلة شائعة</a>
            <a href="#contact">تواصل معنا</a>
          </div>
          <div className="lp-nav-cta">
            {/* Full reload (not next/link): switches document lang/dir via the host rewrite. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="lp-lang" href="/" lang="en" hrefLang="en">EN</a>
            <a className="btn btn-primary lp-nav-book" href={WA}>احجز عبر واتساب</a>
          </div>
        </div>
      </nav>

      {/* hero */}
      <header className="lp-hero" id="top">
        <div className="wrap">
          <span className="eyebrow">عيادة ليزر وتجميل · دير الأسد</span>
          <h1 className="dsp">بشرة أنعم وثقة أكبر، <i>بحجز عبر رسالة واحدة.</i></h1>
          <p className="sub">
            علاجات ليزر وعناية بالبشرة مخصّصة لك مع هيا. أخبرنا بما ترغب به عبر
            واتساب، ومساعدنا الذكي يجد لك موعدًا في أقل من دقيقة.
          </p>
          <div className="lp-actions">
            <a className="btn btn-primary" href={WA}>احجز عبر واتساب</a>
            <a className="btn btn-ghost" href="#treatments">تصفّح العلاجات</a>
          </div>
          <div className="lp-trust">
            <span><i className="dot" /> عناية مخصّصة</span>
            <span><i className="dot" /> آمن لجميع أنواع البشرة</span>
            <span><i className="dot" /> بموعد مسبق</span>
          </div>

          {/* whatsapp booking mock */}
          <div className="lp-chat" aria-hidden="true">
            <div className="top">
              <div className="av">S</div>
              <div>
                <div className="who">Silky Touch مع هيا</div>
                <div className="stat">متصل الآن</div>
              </div>
            </div>
            <div className="body">
              <div className="bub out">مرحبًا! بدّي أعمل ليزر لإزالة الشعر 🙂<span className="t">17:02</span></div>
              <div className="bub in">أهلًا فيك بـSilky Touch! أكيد بنحجزلك. بتفضّل الصبح ولا المسا؟<span className="t">17:02</span></div>
              <div className="bub out">المسا<span className="t">17:03</span></div>
              <div className="bub in">تمام، يوم الأربعاء الساعة 17:00 فاضي. بتحب أأكدلك الموعد؟ ✅<span className="t">17:03</span></div>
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
            <span className="eyebrow">ماذا نقدّم</span>
            <h2 className="dsp">علاجات بنتائج حقيقية تدوم</h2>
            <p>كل علاج يبدأ بفهم بشرتك وما الذي ترغب بتحقيقه.</p>
          </div>
          <div className="lp-grid">
            {TREATMENTS.map(([t, d]) => (
              <a className="lp-card" key={t} href={WA}>
                <h3>{t}</h3>
                <p>{d}</p>
                <span className="go">احجز عبر واتساب ←</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* about */}
      <section className="lp-sec lp-about" id="about">
        <div className="wrap">
          <div className="inner">
            <span className="eyebrow">من العيادة</span>
            <blockquote>
              &rdquo;أنشأتُ Silky Touch ليكون مكانًا هادئًا ومرحّبًا لعلاجات الليزر
              والتجميل، حيث تكون كل خطة مخصّصة، وتشعر دائمًا{" "}
              <i>بالاطمئنان والراحة والثقة.</i>&ldquo;
            </blockquote>
            <div className="sig">هيا<span>المؤسِّسة، Silky Touch · دير الأسد</span></div>
          </div>
        </div>
      </section>

      {/* faq */}
      <section className="lp-sec alt" id="faq">
        <div className="wrap">
          <div className="lp-head">
            <span className="eyebrow">معلومات مفيدة</span>
            <h2 className="dsp">أسئلة وأجوبة</h2>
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
            <h2 className="dsp">جاهز لبشرة أنعم؟</h2>
            <p>راسلنا على واتساب واحجز جلستك الأولى اليوم. سنساعدك على اختيار العلاج المناسب.</p>
            <a className="btn btn-primary" href={WA}>احجز عبر واتساب</a>
          </div>
        </div>
      </section>

      {/* footer */}
      <footer className="lp-foot" id="contact">
        <div className="wrap">
          <div className="grid">
            <div>
              <div className="lp-brand">Silky&nbsp;Touch <i>مع هيا</i></div>
              <p className="tag">علاجات ليزر وتجميل في دير الأسد. احجز بسرعة وسهولة عبر واتساب.</p>
            </div>
            <div>
              <h4>تواصل</h4>
              <ul>
                <li><a href={WA}>واتساب · {PHONE_DISPLAY}</a></li>
                <li><a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
              </ul>
            </div>
            <div>
              <h4>زيارة</h4>
              <ul>
                <li>دير الأسد، إسرائيل</li>
                <li>الأحد – الخميس</li>
                <li>بموعد مسبق</li>
              </ul>
            </div>
          </div>
          <div className="legal">
            © {year} Silky Touch by Haia · עומר דבאח היא · عيادة ليزر وتجميل · دير الأسد، إسرائيل
            {" · "}
            <a href="https://app.silkytouchbyhaia.com" style={{ color: "var(--rose)", textDecoration: "underline" }}>دخول الموظفين</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
