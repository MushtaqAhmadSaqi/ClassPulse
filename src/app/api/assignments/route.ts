import { NextResponse } from "next/server";
import { validateDeadlineInput } from "@/lib/validation/assignments";
import { createSeedDeadlines } from "@/lib/seedData";
import { isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { listClassAssignments, publishAssignment } from "@/lib/server/assignments";
import { dispatchPendingNotificationJobs } from "@/lib/server/notificationDispatch";
import { canPublishDeadlines, requireActiveMembership, isMembershipClassActive } from "@/lib/server/authorization";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const classId = url.searchParams.get("classId") ?? "class-bscs-5a";

  if (!isSupabaseConfigured()) {
    const items = createSeedDeadlines().filter((d) => d.classId === classId);
    return NextResponse.json({ assignments: items, mode: "local" });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await requireActiveMembership(classId, user.id);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const assignments = await listClassAssignments(classId);
  return NextResponse.json({ assignments });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const validation = validateDeadlineInput(body);
  if (!validation.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: validation.fieldErrors },
      { status: 422 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        assignment: {
          id: `dl-${Date.now()}`,
          ...validation.data,
          lifecycle: "active",
          schedulingRevision: 1,
        },
        mode: "local",
      },
      { status: 201 }
    );
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const classId = String((body as Record<string, unknown>).classId ?? "").trim();
  if (!classId) {
    return NextResponse.json({ error: "Class ID is required" }, { status: 400 });
  }
  const membership = await requireActiveMembership(classId, user.id);
  if (!membership || !canPublishDeadlines(membership.role) || !isMembershipClassActive(membership)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const created = await publishAssignment(classId, user.id, validation.data);
  if (created?.id && validation.data.notifyImmediately) {
    await dispatchPendingNotificationJobs({
      assignmentId: created.id,
      limit: 5,
    }).catch(() => undefined);
  }
  return NextResponse.json({ assignment: created }, { status: 201 });
}
