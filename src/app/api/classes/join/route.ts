import { NextResponse } from "next/server";
import { inviteCodeSchema } from "@/lib/validation/classes";
import { createSeedClasses } from "@/lib/seedData";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";

export async function POST(request: Request) {
  const raw = await request.json().catch(() => null);
  const codeResult = inviteCodeSchema.safeParse(
    raw && typeof raw === "object" ? (raw as Record<string, unknown>).code : ""
  );
  if (!codeResult.success) {
    return NextResponse.json(
      { error: codeResult.error.issues[0]?.message ?? "Invalid invite code" },
      { status: 422 }
    );
  }

  if (!isSupabaseConfigured()) {
    const cohort = createSeedClasses().find(
      (c) => c.inviteCode === codeResult.data
    );
    if (!cohort) {
      return NextResponse.json({ error: "Invite code not found" }, { status: 404 });
    }
    if (cohort.status === "archived") {
      return NextResponse.json(
        { error: "This class is archived and closed to new enrollments" },
        { status: 409 }
      );
    }
    return NextResponse.json({ cohort, mode: "local" });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: cohort, error } = await supabase!.rpc("join_cohort", { invite: codeResult.data });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  return NextResponse.json({ cohort });
}
