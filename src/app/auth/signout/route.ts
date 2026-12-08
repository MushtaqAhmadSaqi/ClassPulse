import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/server/supabaseServer";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) return NextResponse.json({ error: "Could not sign out" }, { status: 503 });
  }
  return NextResponse.redirect(new URL("/login", url.origin), { status: 303 });
}
