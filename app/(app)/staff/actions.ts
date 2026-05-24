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
