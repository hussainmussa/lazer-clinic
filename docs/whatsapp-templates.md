# WhatsApp templates for proactive messages

Reminders, post-care, the wellbeing check-up and rebook nudges go out **outside**
WhatsApp's 24-hour service window (the appointment was booked days ago; the
wellbeing check is days *after*). Outside that window WhatsApp delivers **only
approved templates** — free-form text is rejected with **error 63016**.

So each of these messages needs an **approved WhatsApp template**. Two rules
shape the list below:

1. **WhatsApp rejects templates whose body is only a variable.** The body must
   contain real fixed text; variables (`{{1}}`, `{{2}}`) are only for the dynamic
   bits (treatment name, date/time).
2. **A template's fixed text is language-specific.** Each template is approved
   per language, and in Twilio each language is its own Content SID. We serve
   EN / HE / AR, so every message type is **3 templates = 3 SIDs**.

The crons read these SIDs from env vars named `WHATSAPP_<TYPE>_CONTENT_SID_<LANG>`
(e.g. `WHATSAPP_REMINDER_CONTENT_SID_AR`). **If a SID is missing, that message
falls back to free-form** — which only delivers inside the 24h window. So nothing
breaks before approval; messages just won't reach out-of-window clients until the
SIDs are set.

> Category for all of these: **Utility** (they're transactional, tied to a
> specific appointment/course — not marketing). Utility templates approve fast
> and don't count as marketing.

---

## How to create them (Twilio Content Template Builder)

Twilio Console → **Messaging → Content Template Builder → Create new**:

1. **Content type:** `Text`.
2. **Language:** pick English / Hebrew / Arabic (one template per language).
3. Paste the body for that language+type from the tables below. Keep the `{{1}}`
   / `{{2}}` placeholders exactly.
4. Add **sample values** when prompted (e.g. `{{1}}` = "laser — legs", `{{2}}` =
   "Sunday 28 June, 14:00") — Meta needs these to review.
5. **Submit for WhatsApp approval**, category **Utility**.
6. When approved, copy the **Content SID** (`HXxx…`) and set the matching env var
   in Vercel (Production) — see the env-var list at the bottom.

Repeat for all language × type combinations you want live. Minimum to be useful:
the **REMINDER** set (3 languages). POSTCARE / WELLBEING / REBOOK can follow.

---

## REMINDER — `WHATSAPP_REMINDER_CONTENT_SID_{EN,HE,AR}`
Variables: `{{1}}` = treatment name, `{{2}}` = date & time.

| Lang | Body |
|------|------|
| EN | `💜 Reminder from Silky Touch: you have a {{1}} appointment on {{2}}. Reply "cancel" to cancel or "reschedule" to change it. See you soon!` |
| HE | `💜 תזכורת מ-Silky Touch: יש לך תור ל{{1}} ב{{2}}. כדי לבטל כתבו "ביטול", או "שינוי" כדי לשנות מועד. נתראה!` |
| AR | `💜 تذكير من Silky Touch: عندك موعد {{1}} يوم {{2}}. إذا بدك تلغي اكتب "إلغاء"، أو "تغيير" لتغيير الموعد. منتظرينك!` |

> Note: the pre-care prep line (when a treatment has prep instructions) is **not**
> in the template — it's appended only on the free-form fallback. Keeping the
> template to two fixed variables makes approval clean. If prep-in-reminder
> matters, it needs its own template variant; ask and I'll wire it.

## POSTCARE — `WHATSAPP_POSTCARE_CONTENT_SID_{EN,HE,AR}`
Sent ~30 min after the appointment. Variable: `{{1}}` = treatment name.

| Lang | Body |
|------|------|
| EN | `💜 Thanks for visiting Silky Touch! After your {{1}}: use SPF 50+ on the area for ~4 weeks and avoid sauna, hot showers and intense exercise for 24–48h. Mild redness is normal. We're here for any questions 🙏` |
| HE | `💜 תודה שביקרת ב-Silky Touch! לטיפול {{1}}: מרחו SPF 50+ על האזור ~4 שבועות, הימנעו מסאונה, מקלחות חמות ופעילות מאומצת 24–48 שעות. אדמומיות קלה היא נורמלית. נשמח לעזור בכל שאלה 🙏` |
| AR | `💜 شكرًا لزيارتك Silky Touch! بعد {{1}}: ضع/ي واقي شمس SPF 50+ على المنطقة لمدة ~4 أسابيع، وتجنّب/ي الساونا والاستحمام الساخن والمجهود الشديد لمدة 24–48 ساعة. الاحمرار الخفيف طبيعي. نحن هنا لأي سؤال 🙏` |

## WELLBEING — `WHATSAPP_WELLBEING_CONTENT_SID_{EN,HE,AR}`
Sent ~2 days after the appointment. Variable: `{{1}}` = treatment name.

| Lang | Body |
|------|------|
| EN | `💜 Hi! It's been a couple of days since your {{1}} at Silky Touch. How are you feeling — any redness, irritation or concerns? Just reply here and we'll help, or connect you with our team 🙏` |
| HE | `💜 היי! עברו כמה ימים מאז הטיפול שלך ({{1}}) ב-Silky Touch. איך את/ה מרגיש/ה — יש אדמומיות, גירוי או משהו שמטריד? כתבו לנו כאן ונשמח לעזור או לחבר אתכם לצוות 🙏` |
| AR | `💜 مرحبًا! مرّ يومان على جلستك ({{1}}) في Silky Touch. كيف حالك — في أي احمرار أو تهيّج أو شي مقلق؟ اكتب/ي لنا هون ومنساعدك، أو منوصلك بالفريق 🙏` |

## REBOOK nudge — `WHATSAPP_REBOOK_CONTENT_SID_{EN,HE,AR}`
Sent by the daily check-ups cron when a course is due for its next session.
Variable: `{{1}}` = treatment name.

| Lang | Body |
|------|------|
| EN | `💜 Silky Touch: you're due for your next {{1}} session. Want us to find you a time? Just reply here and we'll help you book 🙏` |
| HE | `💜 Silky Touch: הגיע הזמן לפגישת {{1}} הבאה שלך. רוצה שנמצא לך מועד? פשוט השב/י כאן ונעזור לך לקבוע תור 🙏` |
| AR | `💜 Silky Touch: حان وقت جلستك القادمة من {{1}}. بدك نلاقي لك موعد؟ ردّ/ي هون ومنساعدك بالحجز 🙏` |

---

## Env vars to set in Vercel (Production) once approved

```
WHATSAPP_REMINDER_CONTENT_SID_EN=HX...
WHATSAPP_REMINDER_CONTENT_SID_HE=HX...
WHATSAPP_REMINDER_CONTENT_SID_AR=HX...
WHATSAPP_POSTCARE_CONTENT_SID_EN=HX...
WHATSAPP_POSTCARE_CONTENT_SID_HE=HX...
WHATSAPP_POSTCARE_CONTENT_SID_AR=HX...
WHATSAPP_WELLBEING_CONTENT_SID_EN=HX...
WHATSAPP_WELLBEING_CONTENT_SID_HE=HX...
WHATSAPP_WELLBEING_CONTENT_SID_AR=HX...
WHATSAPP_REBOOK_CONTENT_SID_EN=HX...
WHATSAPP_REBOOK_CONTENT_SID_HE=HX...
WHATSAPP_REBOOK_CONTENT_SID_AR=HX...
```

After setting them, redeploy (or they're picked up on the next deploy). Test a
single type by hitting the cron manually:
`curl -H "Authorization: Bearer $CRON_SECRET" https://app.silkytouchbyhaia.com/api/cron/reminders`
— the JSON response lists each send with `ok` / `error` (a `63016` error means
that client was out-of-window and the template wasn't used; check the SID env var).
