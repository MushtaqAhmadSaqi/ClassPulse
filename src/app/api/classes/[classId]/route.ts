import { NextResponse } from "next/server";
import { generateInviteCode } from "@/lib/validation/classes";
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
  { params }: { params: Promise<{ classId: string }> }
) {
  const { classId } = await params;
  const body = (await request.json().catch(() => null)) as {
    action?: "rotate_invite" | "archive" | "restore";
  };
  if (!body || !["rotate_invite", "archive", "restore"].includes(body.action ?? "")) {
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({
      classId,
      action: body.action ?? "updated",
      inviteCode:
        body.action === "rotate_invite" ? generateInviteCode(classId) : undefined,
    });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const membership = await requireActiveMembership(classId, user.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }

  const supabase = await createSupabaseServerClient();
  if (body.action === "rotate_invite") {
    if (
      !canMutateActiveClassAdmin(membership.role, {
        classStatus: getMembershipClassStatus(membership),
      })
    ) {
      return conflictResponse("CLASS_ARCHIVED", "Archived classes cannot rotate invite codes.");
    }
    const cohortObj = Array.isArray(membership.classes) ? membership.classes[0] : membership.classes;
    const cohortName =
      cohortObj && typeof cohortObj === "object" && "name" in cohortObj && typeof cohortObj.name === "string"
        ? cohortObj.name
        : classId;
    const newCode = generateInviteCode(cohortName);
    const { data, error } = await supabase!
      .from("classes")
      .update({ invite_code: newCode })
      .eq("id", classId)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ cohort: data });
  }

  if (body.action === "archive" || body.action === "restore") {
    const status = body.action === "archive" ? "archived" : "active";
    const { data, error } = await supabase!
      .from("classes")
      .update({ status })
      .eq("id", classId)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ cohort: data });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
