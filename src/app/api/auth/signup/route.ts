import { NextResponse } from "next/server";
import { signupSchema } from "@/lib/validation/auth";
import { normalizeInviteCode } from "@/lib/validation/classes";
import { isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";
import { sendWebPushMessage } from "@/lib/server/webPush";

async function notifyAdminsOfPendingSignup(
  worker: NonNullable<ReturnType<typeof createSupabaseWorkerClient>>,
  details: { name: string; email: string; inviteCode: string }
) {
  if (typeof worker.from !== "function") return;
  try {
    let classIds: string[] = [];
    if (details.inviteCode) {
      const { data: matchedClass } = await worker
        .from("classes")
        .select("id")
        .eq("invite_code", details.inviteCode)
        .eq("status", "active")
        .maybeSingle();
      if (matchedClass?.id) classIds = [matchedClass.id];
    }

    if (classIds.length === 0) {
      const { data: activeClasses } = await worker
        .from("classes")
        .select("id")
        .eq("status", "active");
      classIds = (activeClasses ?? []).map((c) => c.id);
    }

    if (classIds.length === 0) return;

    const { data: admins } = await worker
      .from("class_members")
      .select("user_id")
      .in("class_id", classIds)
      .eq("role", "admin")
      .eq("status", "active");

    const adminIds = Array.from(new Set((admins ?? []).map((a) => a.user_id)));
    if (adminIds.length === 0) return;

    const { data: subs } = await worker
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", adminIds)
      .eq("is_active", true);

    if (!subs?.length) return;

    await Promise.all(
      subs.map(async (sub) => {
        const res = await sendWebPushMessage(
          sub.endpoint,
          { p256dh: sub.p256dh, auth: sub.auth },
          {
            title: "New student waiting for approval",
            body: `${details.name} (${details.email}) signed up. Open Admin to approve.`,
            url: "/admin",
            tag: "cp-pending-approval",
          }
        );
        if (!res.delivered && res.expired) {
          await worker
            .from("push_subscriptions")
            .update({ is_active: false })
            .eq("id", sub.id);
        }
      })
    );
  } catch {
    // Signup must succeed even if admin push notification fails.
  }
}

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

  await notifyAdminsOfPendingSignup(worker, {
    name: parsed.data.name,
    email,
    inviteCode: cleanCode,
  });

  return NextResponse.json({ status: "pending_approval", email }, { status: 201 });
}
