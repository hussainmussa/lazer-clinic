"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionStaff } from "@/lib/auth";
import { can } from "@/lib/rbac";
import type { Locale, Role, Staff } from "@/types/database";

export interface ActionResult {
  error?: string;
  id?: string;
}

async function getAdmin(): Promise<Staff | null> {
  const staff = await getSessionStaff();
  if (!staff || !can(staff.role, "staff", "write")) return null;
  return staff;
}

/** A readable, reasonably strong one-time password for a new staff member. */
function generateTempPassword(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export async function inviteStaff(input: {
  full_name: string;
  email: string;
  role: Role;
  preferred_language: Locale;
}): Promise<ActionResult & { password?: string }> {
  if (!(await getAdmin())) return { error: "forbidden" };

  const admin = createAdminClient();
  const password = generateTempPassword();

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email: input.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: input.full_name },
    });

  if (createError || !created.user) {
    return { error: createError?.message ?? "create_failed" };
  }

  // The email lives on the Supabase Auth user (created above); the staff table
  // has no email column, so we don't duplicate it here.
  const { error: insertError } = await admin.from("staff").insert({
    id: created.user.id,
    full_name: input.full_name,
    role: input.role,
    preferred_language: input.preferred_language,
    active: true,
  });

  if (insertError) {
    // Roll back the orphaned auth user so the email can be reused.
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: insertError.message };
  }

  revalidatePath("/staff");
  return { id: created.user.id, password };
}

export async function updateStaff(
  id: string,
  input: {
    full_name: string;
    role: Role;
    preferred_language: Locale;
  },
): Promise<ActionResult> {
  if (!(await getAdmin())) return { error: "forbidden" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("staff")
    .update({
      full_name: input.full_name,
      role: input.role,
      preferred_language: input.preferred_language,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/staff");
  return { id };
}

export async function setStaffActive(
  id: string,
  active: boolean,
): Promise<ActionResult> {
  const admin = await getAdmin();
  if (!admin) return { error: "forbidden" };
  // Guard against an admin locking themselves out mid-session.
  if (id === admin.id && !active) return { error: "self_deactivate" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("staff")
    .update({ active })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/staff");
  return { id };
}

/**
 * Permanently deletes a staff member: nulls out their references (so no FK
 * blocks it and history isn't broken), removes the staff row, then deletes the
 * Supabase Auth user so the login is gone and the email can be reused.
 * Admin-only; you can't delete yourself.
 */
export async function deleteStaff(id: string): Promise<ActionResult> {
  const admin = await getAdmin();
  if (!admin) return { error: "forbidden" };
  if (id === admin.id) return { error: "self_delete" };

  const sb = createAdminClient();
  // Detach references (no DB cascade) so the row can be removed and past
  // messages/handoffs are preserved, just unassigned.
  await sb.from("messages").update({ staff_id: null }).eq("staff_id", id);
  await sb
    .from("conversations")
    .update({ handoff_taken_by: null })
    .eq("handoff_taken_by", id);
  await sb.from("handoffs").update({ assigned_to: null }).eq("assigned_to", id);
  await sb.from("clients").update({ assigned_to: null }).eq("assigned_to", id);
  await sb.from("follow_ups").update({ assigned_to: null }).eq("assigned_to", id);

  const { error } = await sb.from("staff").delete().eq("id", id);
  if (error) return { error: error.message };
  // staff.id === the Supabase Auth user id (set at invite time).
  await sb.auth.admin.deleteUser(id);

  revalidatePath("/staff");
  return { id };
}
