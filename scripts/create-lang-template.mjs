// One-off: (re)create the WhatsApp quick-reply language template with correct
// UTF-8 (Hebrew/Arabic). Run: SID=.. TOKEN=.. OLD=.. node scripts/create-lang-template.mjs
const SID = process.env.SID;
const TOKEN = process.env.TOKEN;
const OLD = process.env.OLD;
const auth = "Basic " + Buffer.from(`${SID}:${TOKEN}`).toString("base64");

const payload = {
  friendly_name: "silkytouch_language_menu",
  language: "en",
  types: {
    "twilio/quick-reply": {
      body:
        "👋 Welcome to Silky Touch by Haia Dabbah!\n" +
        "مرحبًا بكم في Silky Touch by Haia Dabbah!\n" +
        "ברוכים הבאים ל-Silky Touch by Haia Dabbah!\n\n" +
        "Please choose your language / اختر لغتك / בחר שפה:",
      actions: [
        { title: "English", id: "en" },
        { title: "עברית", id: "he" },
        { title: "العربية", id: "ar" },
      ],
    },
    "twilio/text": {
      body: "Welcome! Reply 1 for English, 2 for עברית, 3 for العربية.",
    },
  },
};

const res = await fetch("https://content.twilio.com/v1/Content", {
  method: "POST",
  headers: { Authorization: auth, "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});
const j = await res.json();
console.log("create status:", res.status, "| new SID:", j.sid ?? JSON.stringify(j).slice(0, 300));

if (OLD && j.sid) {
  const del = await fetch(`https://content.twilio.com/v1/Content/${OLD}`, {
    method: "DELETE",
    headers: { Authorization: auth },
  });
  console.log("deleted old template:", del.status);
}
