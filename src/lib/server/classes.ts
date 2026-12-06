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

  const inviteCode = generateInviteCode(input.name);
  const { data, error } = await supabase
    .from("classes")
    .insert({
      name: input.name.trim().toUpperCase(),
      department: input.department.trim(),
      semester: input.semester.trim(),
      invite_code: inviteCode,
      owner_id: input.ownerId,
      status: "active",
    })
    .select()
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create class");

  await supabase.from("class_members").insert({
    class_id: data.id,
    user_id: input.ownerId,
    role: "admin",
    status: "active",
  });

  return data;
}
