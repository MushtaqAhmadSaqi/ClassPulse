import { NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const raw = await request.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(raw);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid email address" },
      { status: 422, headers }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Password recovery is not configured." },
      { status: 503, headers }
    );
  }

  const origin =
    new URL(request.url).origin ||
    (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.auth.resetPasswordForEmail(
    parsed.data.email.trim().toLowerCase(),
    { redirectTo: `${origin}/auth/callback?next=/reset-password` }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400, headers });
  }

  return NextResponse.json({ sent: true }, { headers });
}
