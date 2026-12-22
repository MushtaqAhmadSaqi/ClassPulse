import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/server/supabaseServer";
import { mapClass, mapDeadline, mapPreferences } from "@/lib/appState";
import { canViewClassRoster } from "@/lib/permissions";
import { DEFAULT_PREFERENCES } from "@/lib/seedData";
import type { ClassMember } from "@/types";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "The class database is not configured." }, { status: 503, headers });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const results = await Promise.all([
    supabase.from("users").select("*").eq("id", user.id).single(),
    supabase.from("classes").select("*"),
    supabase.from("assignments").select("*").order("due_at"),
    supabase.from("user_task_status").select("assignment_id").eq("user_id", user.id).eq("is_done", true),
    supabase.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle(),
  ]);
  if (results.some(result => result.error)) {
    return NextResponse.json({ error: "Could not load your class data. Please retry or contact your administrator." }, { status: 503, headers });
  }
  const [profile, cohorts, assignments, completions, preferences] = results;
  const rosterResults = await Promise.all((cohorts.data ?? []).map(c => supabase.rpc("class_roster", { target_class: c.id })));
  if (rosterResults.some(result => result.error)) {
    return NextResponse.json({ error: "Class permissions need a database update. Please contact your administrator." }, { status: 503, headers });
  }
  const members = rosterResults.flatMap((result, index) => (result.data ?? []).map((row: {
    id: string; user_id: string; display_name: string; email: string | null; role: ClassMember["role"]; joined_at: string;
  }) => ({ id: row.id, classId: cohorts.data![index].id, userId: row.user_id, name: row.display_name,
    email: row.email ?? "", role: row.role, status: "active" as const, joinedAt: row.joined_at })));
  const name = profile.data!.display_name;
  return NextResponse.json({
    user: { id: user.id, name, email: user.email ?? "", avatarInitials: name.split(/\s+/).map((s: string) => s[0]).join("").slice(0, 2).toUpperCase(), createdAt: user.created_at },
    classes: (cohorts.data ?? []).map((row) => {
      const mapped = mapClass(row);
      const callerRole = members.find(
        (member) => member.classId === row.id && member.userId === user.id
      )?.role;
      return canViewClassRoster(callerRole) ? mapped : { ...mapped, inviteCode: "" };
    }),
    members,
    deadlines: (assignments.data ?? []).map(row => mapDeadline(row, members)),
    completedIds: (completions.data ?? []).map(row => row.assignment_id),
    preferences: preferences.data ? mapPreferences(preferences.data) : DEFAULT_PREFERENCES,
  }, { headers });
}
