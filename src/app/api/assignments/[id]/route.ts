import { NextResponse } from "next/server";
import { validateDeadlineInput } from "@/lib/validation/assignments";
import { createSeedDeadlines } from "@/lib/seedData";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { dispatchPendingNotificationJobs } from "@/lib/server/notificationDispatch";
import {
  canAdministerClass,
  canManageDeadlines,
  canPurgeCancelledDeadline,
  conflictResponse,
  databaseUnavailableResponse,
  forbiddenResponse,
  isDemoModeEnabled,
  isMembershipClassActive,
  requireActiveMembership,
  unauthorizedResponse,
} from "@/lib/server/authorization";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    const found = createSeedDeadlines().find((d) => d.id === id);
    if (!found) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ assignment: found });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase!
    .from("assignments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await requireActiveMembership(data.class_id, user.id);
  if (!membership) {
    return forbiddenResponse("FORBIDDEN_NOT_MEMBER", "You do not have access to this class.");
  }

  return NextResponse.json({ assignment: data });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const isCancelAction = (body as Record<string, unknown>).lifecycle === "cancelled";

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({
      id,
      updated: true,
      lifecycle: isCancelAction ? "cancelled" : "active",
    });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase!
    .from("assignments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await requireActiveMembership(existing.class_id, user.id);
  if (!membership) {
    return forbiddenResponse("FORBIDDEN_NOT_MEMBER", "You do not have access to this class.");
  }
  if (!canManageDeadlines(membership.role)) {
    return forbiddenResponse(
      "FORBIDDEN_MANAGER_REQUIRED",
      "Manager access (Teacher, CR, GR, or Admin) is required."
    );
  }
  if (!isMembershipClassActive(membership)) {
    return forbiddenResponse("CLASS_ARCHIVED", "Archived classes are read-only.");
  }

  if (existing.lifecycle === "cancelled") {
    return conflictResponse("DEADLINE_READ_ONLY", "Cancelled deadlines are read-only.");
  }

  if (isCancelAction) {
    const { data, error } = await supabase!
      .from("assignments")
      .update({
        lifecycle: "cancelled",
        cancelled_by: user.id,
        cancelled_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await dispatchPendingNotificationJobs({ assignmentId: id, limit: 5 }).catch(
      () => undefined
    );
    return NextResponse.json({ assignment: data });
  }

  const validation = validateDeadlineInput(body);
  if (!validation.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: validation.fieldErrors },
      { status: 422 }
    );
  }

  const dueChanged =
    new Date(existing.due_at).getTime() !==
    new Date(validation.data.dueAt).getTime();

  const { data, error } = await supabase!
    .from("assignments")
    .update({
      title: validation.data.title,
      course: validation.data.course,
      category: validation.data.category,
      due_at: validation.data.dueAt,
      instructions: validation.data.instructions,
      portal_url: validation.data.portalUrl || null,
      scheduling_revision: dueChanged
        ? existing.scheduling_revision + 1
        : existing.scheduling_revision,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (dueChanged) {
    await dispatchPendingNotificationJobs({ assignmentId: id, limit: 5 }).catch(
      () => undefined
    );
  }
  return NextResponse.json({ assignment: data });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({ purged: true, id });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase!
    .from("assignments")
    .select("id, class_id, lifecycle")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await requireActiveMembership(existing.class_id, user.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }

  if (!canPurgeCancelledDeadline(membership.role, existing.lifecycle)) {
    return conflictResponse(
      "PURGE_REQUIRES_CANCELLED",
      "Only soft-cancelled records may be purged."
    );
  }

  const { error } = await supabase!.from("assignments").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ purged: true, id });
}
