/**
 * Shared styles for the public marketing landing, used by both the English
 * (`/welcome`) and Arabic (`/welcome/ar`) pages so the two never drift. The
 * Arabic page appends a small RTL override block of its own.
 */
export const CSS = `
.lp {
  --bg:#ffffff; --soft:#FBF5F8; --ink:#1A1521; --muted:#6E6878; --line:#ECE6EE;
  --rose:#D6336C; --rose-dark:#B82A5A; --rose-soft:#FCE7F0; --wa:#25D366;
  --shadow:0 14px 50px -18px rgba(26,21,33,.22); --shadow-sm:0 4px 16px -8px rgba(26,21,33,.18);
  font-family:var(--font-lp-body),system-ui,sans-serif; color:var(--ink); background:var(--bg);
  line-height:1.6; -webkit-font-smoothing:antialiased; font-size:16px;
}
.lp *,.lp *::before,.lp *::after{box-sizing:border-box;}
.lp a{color:inherit;text-decoration:none;}
.lp .wrap{width:100%;max-width:1120px;margin:0 auto;padding-inline:24px;}
.lp .dsp{font-family:var(--font-lp-display),sans-serif;letter-spacing:-.02em;line-height:1.05;}
.lp .eyebrow{display:inline-block;font-family:var(--font-lp-display),sans-serif;font-size:12.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--rose);background:var(--rose-soft);padding:6px 12px;border-radius:999px;}

/* buttons */
.lp .btn{display:inline-flex;align-items:center;gap:.5ch;font-family:var(--font-lp-display),sans-serif;font-weight:600;font-size:15px;padding:13px 22px;border-radius:12px;transition:transform .18s,background .2s,box-shadow .2s,border-color .2s;}
.lp .btn-primary{background:var(--rose);color:#fff;box-shadow:0 8px 22px -8px rgba(214,51,108,.6);}
.lp .btn-primary:hover{background:var(--rose-dark);transform:translateY(-2px);}
.lp .btn-ghost{border:1px solid var(--line);color:var(--ink);background:#fff;}
.lp .btn-ghost:hover{border-color:#d8cfdd;transform:translateY(-2px);}

/* nav */
.lp-nav{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.82);backdrop-filter:saturate(160%) blur(12px);border-bottom:1px solid var(--line);}
.lp-nav .wrap{display:flex;align-items:center;justify-content:space-between;height:66px;}
.lp-brand{display:flex;align-items:baseline;gap:.45ch;font-family:var(--font-lp-display),sans-serif;font-weight:800;font-size:19px;letter-spacing:-.02em;white-space:nowrap;}
.lp-brand i{color:var(--rose);font-style:normal;}
.lp-links{display:flex;align-items:center;gap:30px;}
.lp-links a{font-size:14.5px;color:var(--muted);font-weight:500;transition:color .2s;}
.lp-links a:hover{color:var(--ink);}
.lp-lang{font-family:var(--font-lp-display),sans-serif;font-weight:600;font-size:13px;color:var(--rose);border:1px solid var(--line);border-radius:999px;padding:6px 12px;}
.lp-lang:hover{border-color:#d8cfdd;}
.lp-nav .btn{padding:9px 16px;font-size:14px;}
.lp-nav-cta{display:flex;align-items:center;gap:12px;}

/* hero */
.lp-hero{position:relative;text-align:center;padding:84px 0 8px;background:radial-gradient(60% 50% at 50% 0%,var(--rose-soft) 0%,transparent 70%);}
.lp-hero h1{margin:22px auto 0;font-size:clamp(36px,6vw,62px);font-weight:800;max-width:16ch;}
.lp-hero h1 i{font-style:normal;color:var(--rose);}
.lp-hero p.sub{margin:22px auto 0;max-width:54ch;font-size:clamp(16px,2vw,19px);color:var(--muted);}
.lp-actions{margin-top:30px;display:flex;gap:13px;justify-content:center;flex-wrap:wrap;}
.lp-trust{margin-top:22px;font-size:13.5px;color:var(--muted);display:flex;gap:18px;justify-content:center;flex-wrap:wrap;}
.lp-trust span{display:inline-flex;align-items:center;gap:7px;}
.lp-trust .dot{width:6px;height:6px;border-radius:50%;background:var(--rose);}

/* chat mock */
.lp-chat{margin:54px auto 0;max-width:420px;background:#fff;border:1px solid var(--line);border-radius:22px;box-shadow:var(--shadow);overflow:hidden;text-align:left;}
.lp-chat .top{display:flex;align-items:center;gap:11px;padding:14px 18px;background:#075E54;color:#fff;}
.lp-chat .av{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#D6336C,#F06595);display:flex;align-items:center;justify-content:center;font-family:var(--font-lp-display);font-weight:800;font-size:15px;color:#fff;}
.lp-chat .who{font-family:var(--font-lp-display);font-weight:700;font-size:15px;line-height:1.2;}
.lp-chat .stat{font-size:11.5px;opacity:.85;}
.lp-chat .body{padding:18px;background:#ECE5DD;display:flex;flex-direction:column;gap:10px;}
.lp-chat .bub{max-width:80%;padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.45;box-shadow:0 1px 1px rgba(0,0,0,.06);}
.lp-chat .in{align-self:flex-start;background:#fff;border-top-left-radius:4px;}
.lp-chat .out{align-self:flex-end;background:#DCF8C6;border-top-right-radius:4px;}
.lp-chat .t{display:block;font-size:10px;color:rgba(0,0,0,.4);text-align:right;margin-top:2px;}

/* generic section */
.lp-sec{padding:88px 0;}
.lp-sec.alt{background:var(--soft);}
.lp-head{text-align:center;max-width:62ch;margin:0 auto 44px;}
.lp-head h2{font-size:clamp(28px,4vw,42px);font-weight:800;margin:14px 0 0;}
.lp-head p{margin:14px 0 0;color:var(--muted);font-size:17px;}

/* value strip */
.lp-values{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;}
.lp-val{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;box-shadow:var(--shadow-sm);}
.lp-val .ic{width:40px;height:40px;border-radius:11px;background:var(--rose-soft);color:var(--rose);display:flex;align-items:center;justify-content:center;margin-bottom:15px;}
.lp-val h3{font-family:var(--font-lp-display);font-weight:700;font-size:18px;margin:0 0 6px;}
.lp-val p{margin:0;color:var(--muted);font-size:14.5px;}

/* treatments grid */
.lp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;}
.lp-card{position:relative;background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;transition:transform .2s,box-shadow .2s,border-color .2s;display:flex;flex-direction:column;}
.lp-card:hover{transform:translateY(-4px);box-shadow:var(--shadow);border-color:#f0d6e2;}
.lp-card h3{font-family:var(--font-lp-display);font-weight:700;font-size:19px;margin:0 0 8px;}
.lp-card p{margin:0 0 18px;color:var(--muted);font-size:14.5px;flex:1;}
.lp-card .go{font-family:var(--font-lp-display);font-weight:600;font-size:14px;color:var(--rose);}

/* about */
.lp-about .inner{max-width:760px;margin:0 auto;text-align:center;}
.lp-about blockquote{margin:0;font-family:var(--font-lp-display);font-weight:600;font-size:clamp(22px,3.2vw,32px);line-height:1.32;letter-spacing:-.01em;}
.lp-about blockquote i{font-style:normal;color:var(--rose);}
.lp-about .sig{margin-top:22px;font-family:var(--font-lp-display);font-weight:700;font-size:16px;}
.lp-about .sig span{display:block;color:var(--muted);font-weight:500;font-size:14px;}

/* faq */
.lp-faq-list{max-width:760px;margin:0 auto;border-top:1px solid var(--line);}
.lp-faq{border-bottom:1px solid var(--line);}
.lp-faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:22px 4px;font-family:var(--font-lp-display);font-weight:600;font-size:17px;}
.lp-faq summary::-webkit-details-marker{display:none;}
.lp-faq summary .plus{flex:none;width:26px;height:26px;border-radius:50%;background:var(--rose-soft);color:var(--rose);display:flex;align-items:center;justify-content:center;font-size:18px;transition:transform .2s;}
.lp-faq[open] summary .plus{transform:rotate(45deg);}
.lp-faq .ans{padding:0 4px 22px;color:var(--muted);font-size:15.5px;max-width:64ch;}

/* cta */
.lp-cta{padding:96px 0;}
.lp-cta .box{background:linear-gradient(135deg,#D6336C,#A61E59);border-radius:28px;padding:64px 32px;text-align:center;color:#fff;box-shadow:var(--shadow);}
.lp-cta h2{font-size:clamp(28px,4.4vw,46px);font-weight:800;margin:0;}
.lp-cta p{margin:16px auto 0;max-width:46ch;color:rgba(255,255,255,.9);font-size:17px;}
.lp-cta .btn-primary{background:#fff;color:var(--rose);margin-top:30px;box-shadow:0 10px 30px -10px rgba(0,0,0,.4);}
.lp-cta .btn-primary:hover{background:#fff;color:var(--rose-dark);}

/* footer */
.lp-foot{border-top:1px solid var(--line);padding:54px 0 40px;}
.lp-foot .grid{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:40px;}
.lp-foot p.tag{color:var(--muted);font-size:14.5px;max-width:34ch;margin:14px 0 0;}
.lp-foot h4{font-family:var(--font-lp-display);font-weight:700;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:var(--ink);margin:0 0 14px;}
.lp-foot ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px;font-size:14.5px;color:var(--muted);}
.lp-foot ul a:hover{color:var(--rose);}
.lp-foot .legal{margin-top:44px;padding-top:22px;border-top:1px solid var(--line);font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;}
.lp-staff{display:inline-flex;align-items:center;gap:.4ch;font-family:var(--font-lp-display),sans-serif;font-weight:600;font-size:13px;color:var(--rose);border:1px solid var(--line);border-radius:999px;padding:8px 16px;white-space:nowrap;transition:border-color .2s,background .2s;}
.lp-staff:hover{border-color:var(--rose);background:var(--rose-soft);}

.lp a:focus-visible,.lp summary:focus-visible{outline:2px solid var(--rose);outline-offset:3px;border-radius:8px;}

@media(max-width:860px){
  .lp-values,.lp-grid{grid-template-columns:1fr 1fr;}
  .lp-foot .grid{grid-template-columns:1fr 1fr;}
}
@media(max-width:620px){
  .lp-links{display:none;}
  .lp-nav .lp-nav-book{display:none;}
  .lp-values,.lp-grid,.lp-foot .grid{grid-template-columns:1fr;}
  .lp-sec{padding:64px 0;}
  .lp-cta .box{padding:48px 22px;}
}
@media(prefers-reduced-motion:reduce){.lp .btn:hover,.lp-card:hover{transform:none;}}

/* RTL overrides — applied on the Arabic page (dir="rtl") */
[dir="rtl"] .lp-chat{text-align:right;}
[dir="rtl"] .lp-chat .in{border-top-left-radius:14px;border-top-right-radius:4px;}
[dir="rtl"] .lp-chat .out{border-top-right-radius:14px;border-top-left-radius:4px;}
[dir="rtl"] .lp-chat .t{text-align:left;}
[dir="rtl"] .lp .eyebrow{letter-spacing:0;text-transform:none;}
[dir="rtl"] .lp .dsp{letter-spacing:0;}
[dir="rtl"] .lp-foot h4{letter-spacing:0;text-transform:none;}
/* Arabic headings: a touch more line-height so diacritics aren't clipped */
[dir="rtl"] .lp-hero h1{line-height:1.15;}
`;
