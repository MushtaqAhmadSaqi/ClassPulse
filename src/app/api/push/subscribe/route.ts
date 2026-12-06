import { NextResponse } from "next/server";
import { pushSubscriptionSchema } from "@/lib/validation/notifications";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";

export async function POST(request: Request) {
  const raw = await request.json().catch(() => null);
  const parsed = pushSubscriptionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 422 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ subscribed: true, mode: "local" });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      platform: parsed.data.platform ?? null,
      timezone: parsed.data.timezone ?? "Asia/Karachi",
      is_active: true,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ subscribed: true });
}

export async function DELETE(request: Request) {
  const raw = (await request.json().catch(() => ({}))) as { endpoint?: string };
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ unsubscribed: true, mode: "local" });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createSupabaseServerClient();
  if (raw.endpoint) {
    await supabase!
      .from("push_subscriptions")
      .update({ is_active: false })
      .eq("user_id", user.id)
      .eq("endpoint", raw.endpoint);
  }
  return NextResponse.json({ unsubscribed: true });
}
