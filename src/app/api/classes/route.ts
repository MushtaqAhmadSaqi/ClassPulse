import { NextResponse } from "next/server";
import { createClassSchema, generateInviteCode } from "@/lib/validation/classes";
import { isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { createCohortClass } from "@/lib/server/classes";

export async function POST(request: Request) {
  const raw = await request.json().catch(() => null);
  const parsed = createClassSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid class fields" },
      { status: 422 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        cohort: {
          id: `class-${Date.now()}`,
          ...parsed.data,
          inviteCode: generateInviteCode(parsed.data.name),
          status: "active",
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

  try {
    const created = await createCohortClass({
      ...parsed.data,
      ownerId: user.id,
    });

    return NextResponse.json({ cohort: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create class" }, { status: 403 });
  }
}
