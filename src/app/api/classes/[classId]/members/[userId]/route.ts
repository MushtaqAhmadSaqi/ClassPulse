import { NextResponse } from "next/server";
import { updateMemberRoleSchema } from "@/lib/validation/classes";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import {
  canAdministerClass,
  canMutateActiveClassAdmin,
  conflictResponse,
  databaseUnavailableResponse,
  forbiddenResponse,
  getMembershipClassStatus,
  isDemoModeEnabled,
  requireActiveMembership,
  unauthorizedResponse,
} from "@/lib/server/authorization";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ classId: string; userId: string }> }
) {
  const { classId, userId } = await params;
  const raw = await request.json().catch(() => null);
  const parsed = updateMemberRoleSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role" }, { status: 422 });
  }

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({ classId, userId, role: parsed.data.role });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) return unauthorizedResponse();

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }
  if (
    !canMutateActiveClassAdmin(membership.role, {
      classStatus: getMembershipClassStatus(membership),
    })
  ) {
    return conflictResponse("CLASS_ARCHIVED", "Archived classes are read-only.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.rpc("manage_cohort_member", {
    target_class: classId, target_user: userId, next_role: parsed.data.role, remove_member: false,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ classId, userId, role: parsed.data.role });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ classId: string; userId: string }> }
) {
  const { classId, userId } = await params;

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({ removed: true, classId, userId });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) return unauthorizedResponse();

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }
  if (
    !canMutateActiveClassAdmin(membership.role, {
      classStatus: getMembershipClassStatus(membership),
    })
  ) {
    return conflictResponse("CLASS_ARCHIVED", "Archived classes are read-only.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.rpc("manage_cohort_member", {
    target_class: classId, target_user: userId, remove_member: true,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ removed: true, classId, userId });
}
