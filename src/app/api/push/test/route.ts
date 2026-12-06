import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      dispatched: true,
      title: "ClassPulse Test Reminder",
      mode: "local",
    });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({
    dispatched: true,
    userId: user.id,
  });
}
