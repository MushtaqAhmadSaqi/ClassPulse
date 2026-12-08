import { NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { sendWebPushMessage } from "@/lib/server/webPush";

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

  const supabase = await createSupabaseServerClient();
  const { data: subscriptions, error } = await supabase!.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", user.id).eq("is_active", true);
  if (error) return NextResponse.json({ error: "Could not load subscriptions" }, { status: 503 });
  if (!subscriptions?.length) return NextResponse.json({ error: "Enable reminders on this device first." }, { status: 409 });
  const results = await Promise.all(subscriptions.map(sub => sendWebPushMessage(sub.endpoint, { p256dh: sub.p256dh, auth: sub.auth },
    { title: "ClassPulse Test Reminder", body: "Your push subscription is working.", url: "/dashboard", tag: "classpulse-test" })));
  if (!results.some(result => result.delivered)) return NextResponse.json({ error: "The test notification could not be delivered." }, { status: 502 });
  return NextResponse.json({ dispatched: true });
}
