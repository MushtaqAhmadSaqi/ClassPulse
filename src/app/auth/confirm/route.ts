import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/server/supabaseServer";
import { sanitizeRedirectPath } from "@/lib/server/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = sanitizeRedirectPath(url.searchParams.get("next"), "/join");

  const supabase = await createSupabaseServerClient();
  if (supabase && tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(new URL(next, url.origin));
    }
    return NextResponse.redirect(
      new URL("/verify-email?error=expired_or_invalid", url.origin)
    );
  }

  return NextResponse.redirect(new URL("/verify-email?error=expired_or_invalid", url.origin));
}
