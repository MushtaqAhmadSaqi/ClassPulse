import { createSupabaseServerClient } from "@/lib/server/supabaseServer";

export { sanitizeRedirectPath } from "@/lib/redirectPath";

export async function getAuthenticatedSessionUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
}
