export type UserRole = "student" | "teacher" | "cr" | "gr" | "admin";

export type AssessmentCategory =
  | "assignment"
  | "quiz"
  | "lab"
  | "project"
  | "exam";

export type DeadlineLifecycle = "active" | "cancelled";

export type ClassLifecycle = "active" | "archived";

export type UrgencyBand = "critical" | "soon" | "upcoming" | "later" | "past";

export type PushStatus = "not-enabled" | "enabled" | "blocked" | "unsupported";

export type DashboardTab = "upcoming" | "past" | "completed";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
  createdAt: string;
}

export interface CohortClass {
  id: string;
  name: string;
  department: string;
  semester: string;
  inviteCode: string;
  status: ClassLifecycle;
  ownerId: string;
  createdAt: string;
}

export interface ClassMember {
  id: string;
  classId: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  status: "active" | "removed";
  joinedAt: string;
}

export interface Deadline {
  id: string;
  classId: string;
  title: string;
  course: string;
  category: AssessmentCategory;
  dueAt: string;
  instructions: string;
  portalUrl?: string;
  lifecycle: DeadlineLifecycle;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  cancelledByName?: string;
  cancelledByRole?: UserRole;
  cancelledAt?: string;
  schedulingRevision: number;
  notifyOnCreate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationActivityItem {
  id: string;
  deadlineId?: string;
  classId: string;
  kind: "published" | "rescheduled" | "cancelled" | "reminder" | "test";
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationPreferences {
  emailDigestEnabled: boolean;
  digestFrequency: "daily" | "urgent_only";
  remind48h: boolean;
  remind24h: boolean;
  remind2h: boolean;
}

export interface OfflineSnapshot {
  userId: string;
  classId: string;
  className: string;
  semester: string;
  classStatus: ClassLifecycle;
  syncedAt: string;
  expiresAt: string;
  deadlines: Pick<Deadline, "id" | "title" | "course" | "category" | "dueAt" | "lifecycle">[];
  completedIds: string[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "warning" | "error";
  actionLabel?: string;
  onAction?: () => void;
}
