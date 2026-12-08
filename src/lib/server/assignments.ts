import { createSupabaseServerClient } from "@/lib/server/supabaseServer";
import type { DeadlineFormValues } from "@/lib/validation/assignments";

export async function listClassAssignments(classId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("assignments")
    .select("*")
    .eq("class_id", classId)
    .order("due_at", { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function publishAssignment(
  classId: string,
  authorId: string,
  values: DeadlineFormValues
) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("assignments")
    .insert({
      class_id: classId,
      author_id: authorId,
      title: values.title,
      course: values.course,
      category: values.category,
      due_at: values.dueAt,
      instructions: values.instructions,
      portal_url: values.portalUrl || null,
      lifecycle: "active",
      scheduling_revision: 1,
      notify_on_create: values.notifyImmediately,
    })
    .select()
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to publish deadline");
  return data;
}
