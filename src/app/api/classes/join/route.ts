import { NextResponse } from "next/server";
import { inviteCodeSchema } from "@/lib/validation/classes";
import { createSeedClasses } from "@/lib/seedData";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { findClassByInviteCode } from "@/lib/server/classes";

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

  const cohort = await findClassByInviteCode(codeResult.data);
  if (!cohort) {
    return NextResponse.json({ error: "Invite code not found" }, { status: 404 });
  }
  if (cohort.status === "archived") {
    return NextResponse.json(
      { error: "This class is archived" },
      { status: 409 }
    );
  }

  const supabase = await createSupabaseServerClient();
  await supabase!.from("class_members").upsert(
    {
      class_id: cohort.id,
      user_id: user.id,
      role: "student",
      status: "active",
    },
    { onConflict: "class_id,user_id" }
  );

  return NextResponse.json({ cohort });
}
