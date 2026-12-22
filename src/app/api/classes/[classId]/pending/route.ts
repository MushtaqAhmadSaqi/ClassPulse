import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { userRoleSchema } from "@/lib/validation/classes";
import {
  canAdministerClass,
  databaseUnavailableResponse,
  forbiddenResponse,
  isDemoModeEnabled,
  isMembershipClassActive,
  requireActiveMembership,
  unauthorizedResponse,
} from "@/lib/server/authorization";

const approveSchema = z.object({
  userId: z.string().uuid(),
  role: userRoleSchema.default("student"),
});

const declineSchema = z.object({
  userId: z.string().uuid(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  const { classId } = await params;

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({ pending: [] });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) {
    return unauthorizedResponse();
  }

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }

  const worker = createSupabaseWorkerClient();
  const supabase = await createSupabaseServerClient();
  if (!worker || !supabase) {
    return NextResponse.json(
      { error: "Pending approvals are not configured." },
      { status: 503 }
    );
  }

  const [{ data, error }, { data: activeMembers }] = await Promise.all([
    worker.auth.admin.listUsers({ page: 1, perPage: 200 }),
    supabase
      .from("class_members")
      .select("user_id")
      .eq("class_id", classId)
      .eq("status", "active"),
  ]);

  if (error) {
    return NextResponse.json(
      { error: "Could not load pending accounts." },
      { status: 503 }
    );
  }

  const activeUserIds = new Set(
    (activeMembers ?? []).map((row) => row.user_id)
  );

  const pending = (data?.users ?? [])
    .filter(
      (u) =>
        !u.email_confirmed_at &&
        u.user_metadata?.approval_status !== "rejected" &&
        !activeUserIds.has(u.id)
    )
    .map((u) => ({
      id: u.id,
      name: String(
        u.user_metadata?.display_name ||
          u.user_metadata?.full_name ||
          (u.email ?? "").split("@")[0] ||
          "Student"
      ),
      email: u.email ?? "",
      createdAt: u.created_at,
      requestedCode:
        typeof u.user_metadata?.requested_invite_code === "string"
          ? u.user_metadata.requested_invite_code
          : undefined,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({ pending });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  const { classId } = await params;
  const raw = await request.json().catch(() => null);
  const parsed = approveSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid approval request" },
      { status: 422 }
    );
  }

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({
      approved: true,
      userId: parsed.data.userId,
      role: parsed.data.role,
      mode: "local",
    });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) {
    return unauthorizedResponse();
  }

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }
  if (!isMembershipClassActive(membership)) {
    return forbiddenResponse("CLASS_ARCHIVED", "Archived classes are read-only.");
  }

  const worker = createSupabaseWorkerClient();
  const supabase = await createSupabaseServerClient();
  if (!worker || !supabase) {
    return NextResponse.json(
      { error: "Pending approvals are not configured." },
      { status: 503 }
    );
  }

  const { error: rpcError } = await supabase.rpc("approve_cohort_member", {
    target_class: classId,
    target_user: parsed.data.userId,
    assigned_role: parsed.data.role,
  });

  if (rpcError) {
    if (
      rpcError.code === "PGRST202" ||
      /approve_cohort_member/i.test(rpcError.message)
    ) {
      return NextResponse.json(
        {
          error:
            "Database approval function is missing. Apply migration 0006_admin_approval.sql in Supabase.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: rpcError.message }, { status: 400 });
  }

  const existingUser = await worker.auth.admin.getUserById(parsed.data.userId);
  const { error: confirmError } = await worker.auth.admin.updateUserById(
    parsed.data.userId,
    {
      email_confirm: true,
      user_metadata: {
        ...(existingUser?.data?.user?.user_metadata ?? {}),
        approval_status: "approved",
      },
    }
  );

  if (confirmError) {
    return NextResponse.json({ error: confirmError.message }, { status: 502 });
  }

  return NextResponse.json({
    approved: true,
    userId: parsed.data.userId,
    role: parsed.data.role,
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  const { classId } = await params;
  const raw = await request.json().catch(() => null);
  const parsed = declineSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid decline request" },
      { status: 422 }
    );
  }

  if (!isSupabaseConfigured()) {
    if (!isDemoModeEnabled()) return databaseUnavailableResponse();
    return NextResponse.json({
      declined: true,
      userId: parsed.data.userId,
      mode: "local",
    });
  }

  const actor = await getAuthenticatedSessionUser();
  if (!actor) {
    return unauthorizedResponse();
  }

  const membership = await requireActiveMembership(classId, actor.id);
  if (!membership || !canAdministerClass(membership.role)) {
    return forbiddenResponse("FORBIDDEN_ADMIN_REQUIRED", "Admin access required");
  }

  const worker = createSupabaseWorkerClient();
  if (!worker) {
    return NextResponse.json(
      { error: "Pending approvals are not configured." },
      { status: 503 }
    );
  }

  const { data: targetData, error: lookupError } =
    await worker.auth.admin.getUserById(parsed.data.userId);
  if (lookupError || !targetData?.user) {
    return NextResponse.json(
      { error: "Pending account not found." },
      { status: 404 }
    );
  }

  if (targetData.user.email_confirmed_at) {
    return NextResponse.json(
      { error: "Confirmed accounts cannot be declined here." },
      { status: 409 }
    );
  }

  const { error: deleteError } = await worker.auth.admin.deleteUser(
    parsed.data.userId
  );
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 502 });
  }

  return NextResponse.json({ declined: true, userId: parsed.data.userId });
}
