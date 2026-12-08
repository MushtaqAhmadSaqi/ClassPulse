import type { UserRole } from "@/types";
import { createSupabaseServerClient } from "@/lib/server/supabaseServer";

export const PRIVILEGED_PUBLISH_ROLES: readonly UserRole[] = [
  "cr",
  "gr",
  "admin",
];

export function canPublishDeadlines(role: UserRole): boolean {
  return PRIVILEGED_PUBLISH_ROLES.includes(role);
}

export function canAdministerClass(role: UserRole): boolean {
  return role === "admin";
}

export function isMembershipClassActive(membership: { classes: unknown }): boolean {
  const cohort = Array.isArray(membership.classes) ? membership.classes[0] : membership.classes;
  return Boolean(cohort && typeof cohort === "object" && "status" in cohort && cohort.status === "active");
}

export async function requireActiveMembership(classId: string, userId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("class_members")
    .select("id, role, status, classes(id, name, status)")
    .eq("class_id", classId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  return data ?? null;
}
