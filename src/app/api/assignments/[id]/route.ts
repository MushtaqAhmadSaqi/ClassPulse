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
  canPublishDeadlines,
  requireActiveMembership,
  isMembershipClassActive,
} from "@/lib/server/authorization";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    const found = createSeedDeadlines().find((d) => d.id === id);
    if (!found) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ assignment: found });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
    return NextResponse.json({
      id,
      updated: true,
      lifecycle: isCancelAction ? "cancelled" : "active",
    });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
  if (!membership || !canPublishDeadlines(membership.role) || !isMembershipClassActive(membership)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (existing.lifecycle === "cancelled") {
    return NextResponse.json({ error: "Cancelled deadlines are read-only." }, { status: 409 });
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
    return NextResponse.json({ purged: true, id });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  if (existing.lifecycle !== "cancelled") {
    return NextResponse.json(
      { error: "Only soft-cancelled records may be purged." },
      { status: 409 }
    );
  }

  const { error } = await supabase!.from("assignments").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ purged: true, id });
}
