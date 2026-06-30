"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { logNotification } from "@/lib/notifications";
import { sendWhatsAppMessage, sendWhatsAppTemplate } from "@/lib/whatsapp";
import {
  reminderText,
  preCareText,
  whenPhrase,
  localizedPrep,
  prepMessage,
} from "@/lib/reminders";
import type { AppointmentStatus, Locale } from "@/types/database";

export interface ActionResult {
  error?: string;
  id?: string;
}

type ReminderApptRow = {
  client_id: string;
  scheduled_at: string;
  clients: { phone: string | null; preferred_language: Locale | null } | null;
  treatment: {
    name_en: string;
    name_he: string;
    name_ar: string;
    prep_instructions: string | null;
    prep_instructions_he: string | null;
    prep_instructions_ar: string | null;
  } | null;
};

/**
 * Manually send the appointment reminder to the client now (the same wording the
 * cron uses). Free-form, so it only reaches a client inside WhatsApp's 24h window
 * until approved templates are wired up — returns the Twilio error otherwise.
 */
export async function sendAppointmentReminder(
  id: string,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(
      "client_id, scheduled_at, clients(phone, preferred_language), treatment:treatments(name_en, name_he, name_ar, prep_instructions, prep_instructions_he, prep_instructions_ar)",
    )
    .eq("id", id)
    .returns<ReminderApptRow[]>()
    .maybeSingle();

  if (error) return { error: error.message };
  const phone = data?.clients?.phone;
  if (!phone) return { error: "no_phone" };

  const lang: Locale = data!.clients?.preferred_language ?? "en";
  const t = data!.treatment;
  const treatment = t ? (t[`name_${lang}`] ?? t.name_en) : "appointment";
  const when = whenPhrase(lang, data!.scheduled_at);
  let msg = reminderText(lang, treatment, when);
  const prep = localizedPrep(lang, {
    base: t?.prep_instructions ?? null,
    he: t?.prep_instructions_he ?? null,
    ar: t?.prep_instructions_ar ?? null,
  });
  if (prep) msg += preCareText(lang, prep);

  // Deliver via the approved REMINDER template when configured — this reaches
  // clients OUTSIDE WhatsApp's 24h window, same as the cron. Free-form (the old
  // behaviour) only delivers in-window; Twilio accepts it but Meta drops it
  // otherwise, which is why a "sent" reminder never arrived. The template can't
  // carry prep, so when it's used we send prep as a follow-up, mirroring the cron.
  // NOTE: static env references (not a computed `process.env[key]`) so the SID is
  // reliably bundled/available at runtime.
  const REMINDER_SID: Record<Locale, string | undefined> = {
    en: process.env.WHATSAPP_REMINDER_CONTENT_SID_EN,
    he: process.env.WHATSAPP_REMINDER_CONTENT_SID_HE,
    ar: process.env.WHATSAPP_REMINDER_CONTENT_SID_AR,
  };
  const PREP_SID: Record<Locale, string | undefined> = {
    en: process.env.WHATSAPP_PREP_CONTENT_SID_EN,
    he: process.env.WHATSAPP_PREP_CONTENT_SID_HE,
    ar: process.env.WHATSAPP_PREP_CONTENT_SID_AR,
  };
  const remSid = REMINDER_SID[lang];
  const res = remSid
    ? await sendWhatsAppTemplate(phone, remSid, { 1: treatment, 2: when })
    : await sendWhatsAppMessage(phone, msg);
  if (res.ok && prep && remSid) {
    const prepSid = PREP_SID[lang];
    if (prepSid) await sendWhatsAppTemplate(phone, prepSid, { 1: treatment, 2: prep });
    else await sendWhatsAppMessage(phone, prepMessage(lang, treatment, prep));
  }
  await logNotification(createAdminClient(), {
    appointment_id: id,
    client_id: data!.client_id,
    type: "manual",
    status: res.ok ? "sent" : "failed",
    error: res.error,
    content: msg,
  });
  if (!res.ok) return { error: res.error ?? "send_failed" };
  return { id };
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
): Promise<ActionResult> {
  const supabase = await createClient();

  // Record who cancelled (and when) so the Cancelled tab can show it; clear it
  // again if the appointment is moved back out of the cancelled state.
  const fields: {
    status: AppointmentStatus;
    cancelled_by?: string | null;
    cancelled_at?: string | null;
  } = { status };
  if (status === "cancelled") {
    const staff = await getSessionStaff();
    fields.cancelled_by = staff?.full_name ?? "staff";
    fields.cancelled_at = new Date().toISOString();
  } else {
    fields.cancelled_by = null;
    fields.cancelled_at = null;
  }

  const { error } = await supabase
    .from("appointments")
    .update(fields)
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/appointments");
  return { id };
}

/**
 * Moves an appointment to a new start time. The duration (duration_min) is
 * unchanged, so the slot length stays intact.
 */
export async function rescheduleAppointment(
  id: string,
  scheduledAt: string,
): Promise<ActionResult> {
  const when = new Date(scheduledAt);
  if (Number.isNaN(when.getTime())) return { error: "invalid_date" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("appointments")
    .update({ scheduled_at: when.toISOString() })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/appointments");
  return { id };
}
