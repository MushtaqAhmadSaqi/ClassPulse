import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/validation/auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const raw = await request.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(raw);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid password details" },
      { status: 422, headers }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Password reset is not configured." },
      { status: 503, headers }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 401, headers });
  }

  return NextResponse.json({ updated: true }, { headers });
}
