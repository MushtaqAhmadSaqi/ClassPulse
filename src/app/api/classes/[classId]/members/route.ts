import { NextResponse } from "next/server";
import { createSeedMembers } from "@/lib/seedData";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import {
  canAdministerClass,
  canViewClassRoster,
  databaseUnavailableResponse,
  forbiddenResponse,
  isDemoModeEnabled,
  requireActiveMembership,
  unauthorizedResponse,
} from "@/lib/server/authorization";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  const { classId } = await params;

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    const members = createSeedMembers()
      .filter((m) => m.classId === classId && m.status === "active")
      .map(({ id, userId, name, role, joinedAt }) => ({
        id,
        userId,
        name,
        role,
        joinedAt,
      }));
    return NextResponse.json({ members });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const membership = await requireActiveMembership(classId, user.id);
  if (!membership) {
    return forbiddenResponse("FORBIDDEN_NOT_MEMBER", "You do not have access to this class.");
  }
  if (!canViewClassRoster(membership.role)) {
    return forbiddenResponse(
      "FORBIDDEN_MANAGER_REQUIRED",
      "Manager access (Teacher, CR, GR, or Admin) is required."
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase!.rpc("class_roster", { target_class: classId });
  if (error) return NextResponse.json({ error: "Could not load roster" }, { status: 503 });

  const sanitized = (data ?? []).map((row: { id: string; user_id: string; role: string; joined_at: string; display_name: string; email?: string }) => ({
    id: row.id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at,
    name: row.display_name,
    ...(canAdministerClass(membership.role)
      ? { email: row.email }
      : {}),
  }));

  return NextResponse.json({ members: sanitized });
}
