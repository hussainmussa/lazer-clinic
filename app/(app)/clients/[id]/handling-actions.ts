"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { CourseStatus, PipelineStage } from "@/types/database";

// Per-client "handling" mutations: owner/pipeline, treatment courses, follow-ups.
// Enforcement is via RLS (the server client carries the staff member's session);
// these only drive the UI and shape the writes.

export interface ActionResult {
  error?: string;
  id?: string;
}

function revalidateClient(clientId: string) {
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
  revalidatePath("/");
}

/* ----------------------------- Owner & pipeline ---------------------------- */

export async function setClientOwner(
  clientId: string,
  staffId: string | null,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .update({ assigned_to: staffId })
    .eq("id", clientId);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id: clientId };
}

export async function setClientPipelineStage(
  clientId: string,
  stage: PipelineStage,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .update({ pipeline_stage: stage })
    .eq("id", clientId);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id: clientId };
}

/* ------------------------------- Follow-ups -------------------------------- */

export async function createFollowUp(
  clientId: string,
  input: { title: string; due_date?: string | null; assigned_to?: string | null },
): Promise<ActionResult> {
  const title = input.title.trim();
  if (!title) return { error: "empty" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("follow_ups")
    .insert({
      client_id: clientId,
      title,
      due_date: input.due_date || null,
      assigned_to: input.assigned_to || null,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id: data.id };
}

export async function setFollowUpDone(
  id: string,
  clientId: string,
  done: boolean,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("follow_ups")
    .update({ done, completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id };
}

export async function deleteFollowUp(
  id: string,
  clientId: string,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("follow_ups").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id };
}

/* ---------------------------- Treatment courses ---------------------------- */

export async function createCourse(
  clientId: string,
  input: {
    treatment_id: string;
    total_sessions: number;
    interval_weeks?: number | null;
    completed_sessions?: number;
  },
): Promise<ActionResult> {
  if (!input.treatment_id) return { error: "no_treatment" };
  const total = Math.max(1, Math.floor(input.total_sessions || 1));
  const done = Math.min(total, Math.max(0, Math.floor(input.completed_sessions ?? 0)));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("treatment_courses")
    .insert({
      client_id: clientId,
      treatment_id: input.treatment_id,
      total_sessions: total,
      completed_sessions: done,
      interval_weeks: input.interval_weeks || null,
      status: done >= total ? "completed" : "active",
      started_at: new Date().toISOString().slice(0, 10),
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id: data.id };
}

/** Increment/decrement completed sessions by `delta`, clamped to [0, total]. */
export async function adjustCourseSessions(
  id: string,
  clientId: string,
  delta: number,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: course, error: readErr } = await supabase
    .from("treatment_courses")
    .select("total_sessions, completed_sessions")
    .eq("id", id)
    .single();
  if (readErr || !course) return { error: readErr?.message ?? "not_found" };

  const next = Math.min(
    course.total_sessions,
    Math.max(0, course.completed_sessions + delta),
  );
  const { error } = await supabase
    .from("treatment_courses")
    .update({
      completed_sessions: next,
      status: next >= course.total_sessions ? "completed" : "active",
    })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id };
}

export async function setCourseStatus(
  id: string,
  clientId: string,
  status: CourseStatus,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("treatment_courses")
    .update({ status })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id };
}

export async function deleteCourse(
  id: string,
  clientId: string,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("treatment_courses")
    .delete()
    .eq("id", id);
  if (error) return { error: error.message };
  revalidateClient(clientId);
  return { id };
}
