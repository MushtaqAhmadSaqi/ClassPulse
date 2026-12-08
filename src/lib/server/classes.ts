import { createSupabaseServerClient } from "@/lib/server/supabaseServer";
import { generateInviteCode, normalizeInviteCode } from "@/lib/validation/classes";

export async function findClassByInviteCode(rawCode: string) {
  const code = normalizeInviteCode(rawCode);
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("classes")
    .select("id, name, department, semester, status, invite_code")
    .eq("invite_code", code)
    .maybeSingle();

  return data ?? null;
}

export async function createCohortClass(input: {
  name: string;
  department: string;
  semester: string;
  ownerId: string;
}) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("create_cohort", {
    class_name: input.name, class_department: input.department,
    class_semester: input.semester, class_invite: generateInviteCode(input.name),
  });

  if (error || !data) throw new Error(error?.message ?? "Failed to create class");

  return data;
}
