// One-off: create the WhatsApp list-picker template for appointment time slots.
// The body is just "{{1}}" so the bot can pass a fully localized prompt;
// the items are language-neutral times (09:00–17:00).
//   SID=.. TOKEN=.. node scripts/create-timeslots-template.mjs
const SID = process.env.SID;
const TOKEN = process.env.TOKEN;
const auth = "Basic " + Buffer.from(`${SID}:${TOKEN}`).toString("base64");

const hours = [];
for (let h = 9; h <= 17; h++) {
  const t = `${String(h).padStart(2, "0")}:00`;
  hours.push({ item: t, id: t });
}

const payload = {
  friendly_name: "laser_clinic_time_slots",
  language: "en",
  variables: { 1: "Please choose a time:" },
  types: {
    "twilio/list-picker": {
      body: "{{1}}",
      button: "Choose a time",
      items: hours,
    },
    "twilio/text": {
      body: "{{1}}\nAvailable times: 09:00, 10:00, 11:00, 12:00, 13:00, 14:00, 15:00, 16:00, 17:00. Reply with a time.",
    },
  },
};

const res = await fetch("https://content.twilio.com/v1/Content", {
  method: "POST",
  headers: { Authorization: auth, "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});
const j = await res.json();
console.log("status:", res.status, "| SID:", j.sid ?? JSON.stringify(j).slice(0, 300));
