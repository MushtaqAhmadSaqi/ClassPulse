import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const raw = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(raw);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid login credentials" },
      { status: 422, headers }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Sign in is not configured." },
      { status: 503, headers }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.auth.signInWithPassword({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
  });

  if (error) {
    if (/email not confirmed/i.test(error.message)) {
      return NextResponse.json(
        {
          error:
            "Your account is still waiting for Class Admin approval. You will be added shortly — please try signing in again once approved.",
        },
        { status: 403, headers }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 401, headers });
  }

  return NextResponse.json({ signedIn: true }, { headers });
}
