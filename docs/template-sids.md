# WhatsApp template Content SIDs (submitted 2026-06-27)

All 12 created in Twilio + submitted to Meta for approval (category **Utility**),
status `received` (pending review). **Content SIDs are not secrets.**

⚠️ **Do NOT set these env vars in Vercel until the template is `approved`.** The
cron uses the template SID whenever it's set; if the SID points at a not-yet-
approved template, Twilio rejects the send AND the free-form fallback won't kick
in (fallback only triggers when no SID is set). So setting them early would
*break* the currently-working in-window sends. Set each one only once its status
is `approved`.

Check status anytime:
`GET https://content.twilio.com/v1/Content/<SID>/ApprovalRequests` (Twilio auth) →
`whatsapp.status`.

| Env var (Vercel, Production) | Content SID |
|---|---|
| `WHATSAPP_REMINDER_CONTENT_SID_EN`  | `HX58725567f514a5a575d4f46f608aa154` |
| `WHATSAPP_REMINDER_CONTENT_SID_HE`  | `HXfbc431137389e695bc61c037beb6edce` |
| `WHATSAPP_REMINDER_CONTENT_SID_AR`  | `HXcbb9a15edf7167d6b600ca082b9d2ad8` |
| `WHATSAPP_POSTCARE_CONTENT_SID_EN`  | `HXc343889de83ba9e14d343dbecad6848c` |
| `WHATSAPP_POSTCARE_CONTENT_SID_HE`  | `HX91a4a0c49d7fba8d7cd2b8d39f870fde` |
| `WHATSAPP_POSTCARE_CONTENT_SID_AR`  | `HX9e465bb8ee721afb7a3f5e8f1b7f9542` |
| `WHATSAPP_WELLBEING_CONTENT_SID_EN` | `HX64ba406b2819c09746e4cede645e122f` |
| `WHATSAPP_WELLBEING_CONTENT_SID_HE` | `HX7108557bb5bfb9f396c4e81d71192e53` |
| `WHATSAPP_WELLBEING_CONTENT_SID_AR` | `HX281c3b276bd5bab8acd1195982b3a8dc` |
| `WHATSAPP_REBOOK_CONTENT_SID_EN`    | `HX101a8451912cb4f8244f470b5b55a044` |
| `WHATSAPP_REBOOK_CONTENT_SID_HE`    | `HXf0c607aea45aa5a16e408665e10c7b57` |
| `WHATSAPP_REBOOK_CONTENT_SID_AR`    | `HX73da458ee778729e6476b1539275d5d4` |

After setting the approved ones, **redeploy** (`vercel --prod`) so they take effect.

---

## New-format reminders + prep templates (submitted 2026-06-28, pending)

Submitted to keep reminders live (old templates) while the new format + prep get
approved, then swap. On approval:
- **reminder2** → overwrite the existing `WHATSAPP_REMINDER_CONTENT_SID_<LANG>` with the new SID (new line-break/relative format).
- **prep** → set `WHATSAPP_PREP_CONTENT_SID_<LANG>` (cron sends it as a follow-up when the treatment has prep; reaches out-of-window clients).

| Template | Content SID |
|---|---|
| `silky_reminder2_en` → `WHATSAPP_REMINDER_CONTENT_SID_EN` | `HX1055ad1111928f7b7855e75d79afe226` |
| `silky_reminder2_he` → `WHATSAPP_REMINDER_CONTENT_SID_HE` | `HX75ae7fb0311b25499e60ca274581d8a6` |
| `silky_reminder2_ar` → `WHATSAPP_REMINDER_CONTENT_SID_AR` | `HXa9a3c40b20a3515c03287986dbd04c6b` |
| `silky_prep_en` → `WHATSAPP_PREP_CONTENT_SID_EN` | `HX628c5f9af6812cc2446644fbbe286c73 (prep2 — first set REJECTED: variable at end)` |
| `silky_prep_he` → `WHATSAPP_PREP_CONTENT_SID_HE` | `HX51e0ac9df4b885db5aad8dc3ec00fdf5 (prep2)` |
| `silky_prep_ar` → `WHATSAPP_PREP_CONTENT_SID_AR` | `HXe3c45a44aaf863e80832f492cdc33d5a (prep2)` |
