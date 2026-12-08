import type { CohortClass, Deadline, ClassMember, UserProfile, NotificationPreferences } from "@/types";
import type { Database } from "@/types/database";

type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

export interface AppState {
  user: UserProfile;
  classes: CohortClass[];
  members: ClassMember[];
  deadlines: Deadline[];
  completedIds: string[];
  preferences: NotificationPreferences;
}

export function mapClass(row: Row<"classes">): CohortClass {
  return { id: row.id, name: row.name, department: row.department, semester: row.semester,
    inviteCode: row.invite_code, status: row.status, ownerId: row.owner_id, createdAt: row.created_at };
}

export function mapDeadline(row: Row<"assignments">, members: ClassMember[] = []): Deadline {
  const author = members.find(m => m.classId === row.class_id && m.userId === row.author_id);
  const cancelledBy = members.find(m => m.classId === row.class_id && m.userId === row.cancelled_by);
  return { id: row.id, classId: row.class_id, title: row.title, course: row.course,
    category: row.category, dueAt: row.due_at, instructions: row.instructions,
    portalUrl: row.portal_url ?? undefined, lifecycle: row.lifecycle,
    authorId: row.author_id, authorName: author?.name ?? "Class representative", authorRole: author?.role ?? "cr",
    cancelledByName: cancelledBy?.name, cancelledByRole: cancelledBy?.role,
    cancelledAt: row.cancelled_at ?? undefined, schedulingRevision: row.scheduling_revision,
    notifyOnCreate: row.notify_on_create ?? false, createdAt: row.created_at, updatedAt: row.updated_at };
}

export function mapPreferences(row: Row<"notification_preferences">): NotificationPreferences {
  return { emailDigestEnabled: row.email_digest_enabled, digestFrequency: row.digest_frequency,
    remind48h: row.remind_48h, remind24h: row.remind_24h, remind2h: row.remind_2h };
}
