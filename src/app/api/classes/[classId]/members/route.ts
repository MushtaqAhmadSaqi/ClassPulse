import { NextResponse } from "next/server";
import { createSeedMembers } from "@/lib/seedData";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import {
  canAdministerClass,
  canPublishDeadlines,
  requireActiveMembership,
} from "@/lib/server/authorization";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  const { classId } = await params;

  if (!isSupabaseConfigured()) {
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await requireActiveMembership(classId, user.id);
  if (!membership || !canPublishDeadlines(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const isAdmin = canAdministerClass(membership.role);
  const { data } = await supabase!
    .from("class_members")
    .select("id, user_id, role, joined_at, users(display_name, email)")
    .eq("class_id", classId)
    .eq("status", "active");

  const sanitized = (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at,
    name: (row.users as { display_name?: string } | null)?.display_name ?? "Member",
    ...(isAdmin
      ? { email: (row.users as { email?: string } | null)?.email }
      : {}),
  }));

  return NextResponse.json({ members: sanitized });
}
