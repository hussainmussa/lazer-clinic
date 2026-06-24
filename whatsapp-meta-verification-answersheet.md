# Meta Business Verification — Answer Sheet (Silky Touch)

Fill the blanks once Haia sends the עוסק מורשה, then copy each value **verbatim** into the
matching Meta Business Manager field. The #1 cause of rejection is a name/address mismatch, so
type exactly what's printed on the certificate — same spelling, spacing, and language.

> Where to submit: **business.facebook.com → Business Settings → Security Center →
> Business Verification → Start verification**. Needs the Facebook login that owns the
> Meta Business account (WABA `1477710811043699`).

---

## 1. Legal business details (must match the עוסק מורשה exactly)

| Meta field | Value to enter | Source |
|---|---|---|
| **Legal business name** | `__________________________` | exactly as on the certificate (often the owner's full name, e.g. Haia Dabbah) |
| **Business / tax ID** (עוסק number) | `__________________________` | the עוסק number on the certificate |
| **Country** | `Israel` | — |
| **Registered address — street** | `__________________________` | as on the certificate |
| **City** | `__________________________` | as on the certificate |
| **Postal / ZIP code** | `__________________________` | as on the certificate |

## 2. Contact (Meta sends a confirmation code here)

| Meta field | Value to enter | Notes |
|---|---|---|
| **Business phone number** | `__________________________` | can be Haia's normal number; Meta calls/texts a code |
| **Business email** | `__________________________` | any working email |
| **Confirmation method** | ☐ Phone call  ☐ SMS  ☐ Email | pick whichever Haia can receive on |

## 3. Supporting document (upload)

| Item | Status |
|---|---|
| **תעודת עוסק מורשה** (clear scan/photo/PDF) | ☐ attached |
| Backup proof of address (utility bill / bank statement), *if Meta asks* | ☐ on hand |

> The name + address on the uploaded document **must** match section 1 above.

## 4. WhatsApp display name & profile (set in WhatsApp Manager, reviewed separately)

| Field | Value |
|---|---|
| **Display name** | `Silky Touch` |
| **About** | `Silky Touch by Haia Dabbah` |
| **Category / vertical** | `Professional services` (Beauty / clinic) |
| **Description** | `__________________________` |
| **Address (public profile)** | `__________________________` |
| **Email (public profile)** | `__________________________` |
| **Website / IG / FB** (optional) | `__________________________` |
| **Logo** | `silky-touch-logo.png` (already in the app) |

---

## Submission order (so nothing stalls)
1. Upload the **עוסק מורשה** + enter sections 1–2 → submit **Business Verification**.
2. Receive Meta's **confirmation code** (section 2) and enter it.
3. Wait for Meta's review (with a real document this is faster than the blind appeal).
4. When the WABA is reinstated → tell Claude. The sender flips **ONLINE**, then:
   `node scripts/whatsapp-sender-setup.mjs` pushes display name + profile + webhook,
   and the app is redeployed → **bot live on +972535605685**.

## Common rejection traps
- Legal name typed as the **brand** ("Silky Touch") instead of the **registered name** → use the registered name in section 1; the brand goes only in the display-name field.
- Address abbreviations that don't match the certificate (St. vs Street, etc.).
- Document photo cropped / glare / unreadable → re-shoot flat, all four corners visible.
