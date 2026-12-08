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
