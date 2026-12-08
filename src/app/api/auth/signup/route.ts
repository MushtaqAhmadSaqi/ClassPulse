import { NextResponse } from "next/server";
import { signupSchema } from "@/lib/validation/auth";
import { normalizeInviteCode } from "@/lib/validation/classes";
import { isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";

export async function POST(request: Request) {
  const raw = await request.json().catch(() => null);
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const parsed = signupSchema.safeParse({
    name: body.name,
    email: body.email,
    password: body.password,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid signup details" },
      { status: 422 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const cleanCode = normalizeInviteCode(String(body.inviteCode ?? ""));

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { status: "pending_approval", email, mode: "local" },
      { status: 201 }
    );
  }

  const worker = createSupabaseWorkerClient();
  if (!worker) {
    return NextResponse.json(
      { error: "Account registration is not configured." },
      { status: 503 }
    );
  }

  const { error } = await worker.auth.admin.createUser({
    email,
    password: parsed.data.password,
    email_confirm: false,
    user_metadata: {
      display_name: parsed.data.name,
      approval_status: "pending",
      ...(cleanCode ? { requested_invite_code: cleanCode } : {}),
    },
  });

  if (error) {
    if (/already been registered|already exists|duplicate/i.test(error.message)) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Sign in or wait for your Class Admin to approve it.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ status: "pending_approval", email }, { status: 201 });
}
