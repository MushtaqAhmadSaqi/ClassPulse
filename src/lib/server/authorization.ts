import { NextResponse } from "next/server";
import type { ClassLifecycle } from "@/types";
import { createSupabaseServerClient } from "@/lib/server/supabaseServer";
import {
  MANAGER_ROLES,
  canAdministerClass,
  canManageDeadlines,
  canMutateActiveClassAdmin,
  canPurgeCancelledDeadline,
  canTrackPersonalCompletion,
  canViewClassRoster,
  isManagerRole,
} from "@/lib/permissions";

export {
  MANAGER_ROLES as PRIVILEGED_PUBLISH_ROLES,
  isManagerRole as canPublishDeadlines,
  canManageDeadlines,
  canViewClassRoster,
  canAdministerClass,
  canMutateActiveClassAdmin,
  canPurgeCancelledDeadline,
  canTrackPersonalCompletion,
};

export type AuthorizationErrorCode =
  | "DB_NOT_CONFIGURED"
  | "UNAUTHORIZED"
  | "FORBIDDEN_NOT_MEMBER"
  | "FORBIDDEN_MANAGER_REQUIRED"
  | "FORBIDDEN_ADMIN_REQUIRED"
  | "CLASS_ARCHIVED"
  | "DEADLINE_READ_ONLY"
  | "PURGE_REQUIRES_CANCELLED"
  | "VALIDATION_ERROR";

export function isDemoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export function databaseUnavailableResponse() {
  return NextResponse.json(
    {
      error: "The class database is not configured.",
      code: "DB_NOT_CONFIGURED" satisfies AuthorizationErrorCode,
    },
    { status: 503 }
  );
}

export function unauthorizedResponse() {
  return NextResponse.json(
    {
      error: "Unauthorized",
      code: "UNAUTHORIZED" satisfies AuthorizationErrorCode,
    },
    { status: 401 }
  );
}

export function forbiddenResponse(code: AuthorizationErrorCode, error: string) {
  return NextResponse.json({ error, code }, { status: 403 });
}

export function conflictResponse(code: AuthorizationErrorCode, error: string) {
  return NextResponse.json({ error, code }, { status: 409 });
}

export function isMembershipClassActive(membership: { classes: unknown }): boolean {
  const cohort = Array.isArray(membership.classes) ? membership.classes[0] : membership.classes;
  return Boolean(cohort && typeof cohort === "object" && "status" in cohort && cohort.status === "active");
}

export function getMembershipClassStatus(membership: { classes: unknown }): ClassLifecycle {
  return isMembershipClassActive(membership) ? "active" : "archived";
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

export async function requireAnyActiveAdminMembership(userId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("class_members")
    .select("id, class_id, role, status")
    .eq("user_id", userId)
    .eq("role", "admin")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  return data ?? null;
}
