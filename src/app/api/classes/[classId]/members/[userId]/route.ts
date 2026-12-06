import { NextResponse } from "next/server";
import { updateMemberRoleSchema } from "@/lib/validation/classes";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import {
  canAdministerClass,
  requireActiveMembership,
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
    return NextResponse.json({ classId, userId, role: parsed.data.role });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!
    .from("class_members")
    .update({ role: parsed.data.role })
    .eq("class_id", classId)
    .eq("user_id", userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ classId, userId, role: parsed.data.role });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ classId: string; userId: string }> }
) {
  const { classId, userId } = await params;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ removed: true, classId, userId });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!
    .from("class_members")
    .update({ status: "removed" })
    .eq("class_id", classId)
    .eq("user_id", userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ removed: true, classId, userId });
}
