# Meta Business Verification — Answer Sheet (Silky Touch) — FILLED

Values below come from Haia's **תעודת עוסק מורשה (#205529316)** and the contact details he sent.
Copy each into the matching Meta Business Manager field **verbatim**. The legal name/address must
match the certificate exactly — that's the #1 rejection cause.

> Where to submit: **business.facebook.com → Business Settings → Security Center →
> Business Verification → Start verification**. Needs the Facebook login that owns the
> Meta Business account (WABA `1477710811043699`).

---

## 1. Legal business details (match the עוסק מורשה exactly)

| Meta field | Value to enter |
|---|---|
| **Legal business name** | `עומר דבאח היא`  (שם העוסק on the certificate) |
| **Business / tax ID** | `205529316` |
| **Country** | `Israel` |
| **Registered address / city** | `דייר אל-אסד` (Deir al-Asad) |
| **Postal code** | *(none on certificate — leave blank or use locality default)* |

> Note: trade name on the certificate is `מגע משי ע"י היא` and registration date `01/01/2024`,
> issued by `מע"מ עכו`. Not required fields, but handy if Meta asks.

## 2. Contact (Meta sends a confirmation code here)

| Meta field | Value to enter |
|---|---|
| **Business phone number** | `+972543636003`  (0543636003) |
| **Business email** | `Silkytouch.byhaia@gmail.com` |
| **Confirmation method** | SMS or call to the number above (Haia receives it) |

## 3. Supporting document (upload)

| Item | Status |
|---|---|
| **תעודת עוסק מורשה** — `/Users/hussain/Downloads/Scan17-01-2024-181133.pdf` | ✅ received |
| Backup proof of address (if Meta asks) | on hand if needed |

## 4. WhatsApp display name & profile (WhatsApp Manager / set via script)

| Field | Value |
|---|---|
| **Display name** | `Silky Touch by Haia` |
| **About** | `Silky Touch by Haia — laser & aesthetics` |
| **Category / vertical** | `Beauty, spa & salon` (BEAUTY) |
| **Description** | `Laser & aesthetic treatments at Silky Touch by Haia, Deir al-Asad.` |
| **Address (public)** | `Deir al-Asad` |
| **Email (public)** | `Silkytouch.byhaia@gmail.com` |
| **Website / IG / FB** | *(none provided yet)* |
| **Logo** | `silky-touch-logo.png` (served at /silky-touch-logo.png) |

---

## Submission order
1. Upload the **עוסק מורשה** + enter sections 1–2 → submit **Business Verification**.
2. Receive Meta's **confirmation code** on `+972543636003` and enter it.
3. Wait for Meta's review (faster now with a real document).
4. When the WABA is reinstated → the sender flips **ONLINE**, then run:
   `node scripts/whatsapp-sender-setup.mjs` (pushes display name + profile + webhook) → redeploy → **bot live**.

## Rejection traps (already handled here)
- Legal name = the **registered name** `עומר דבאח היא`, NOT the brand "Silky Touch". ✅
- Address spelled as on the certificate: `דייר אל-אסד`. ✅
- Certificate scan is clear and complete. ✅
