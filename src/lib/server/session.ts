import { createSupabaseServerClient } from "@/lib/server/supabaseServer";

export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(candidate)) {
    return fallback;
  }
  return candidate;
}

export async function getAuthenticatedSessionUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
}
