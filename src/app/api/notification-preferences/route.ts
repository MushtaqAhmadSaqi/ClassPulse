import { NextResponse } from "next/server";
import { notificationPreferencesSchema } from "@/lib/validation/notifications";
import { DEFAULT_PREFERENCES } from "@/lib/seedData";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { mapPreferences } from "@/lib/appState";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ preferences: DEFAULT_PREFERENCES });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase!
    .from("notification_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return NextResponse.json({ preferences: data ? mapPreferences(data) : DEFAULT_PREFERENCES });
}

export async function PUT(request: Request) {
  const raw = await request.json().catch(() => null);
  const parsed = notificationPreferencesSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences" }, { status: 422 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ preferences: parsed.data, mode: "local" });
  }

  const user = await getAuthenticatedSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase!.from("notification_preferences").upsert({
    user_id: user.id,
    email_digest_enabled: parsed.data.emailDigestEnabled,
    digest_frequency: parsed.data.digestFrequency,
    remind_48h: parsed.data.remind48h,
    remind_24h: parsed.data.remind24h,
    remind_2h: parsed.data.remind2h,
    updated_at: new Date().toISOString(),
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ preferences: parsed.data });
}
