import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";

const bodySchema = z.object({ isDone: z.boolean() });

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const raw = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid completion state" }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      assignmentId: id,
      isDone: parsed.data.isDone,
      updatedAt: new Date().toISOString(),
    });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.from("user_task_status").upsert(
    {
      user_id: user.id,
      assignment_id: id,
      is_done: parsed.data.isDone,
      completed_at: parsed.data.isDone ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,assignment_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ assignmentId: id, isDone: parsed.data.isDone });
}
