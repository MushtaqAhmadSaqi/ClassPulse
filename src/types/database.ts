export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          display_name: string;
          email: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          email: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          email?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      classes: {
        Row: {
          id: string;
          name: string;
          department: string;
          semester: string;
          invite_code: string;
          status: "active" | "archived";
          owner_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          department: string;
          semester: string;
          invite_code: string;
          status?: "active" | "archived";
          owner_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          department?: string;
          semester?: string;
          invite_code?: string;
          status?: "active" | "archived";
          updated_at?: string;
        };
        Relationships: [];
      };
      class_members: {
        Row: {
          id: string;
          class_id: string;
          user_id: string;
          role: "student" | "teacher" | "cr" | "gr" | "admin";
          status: "active" | "removed";
          joined_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          class_id: string;
          user_id: string;
          role?: "student" | "teacher" | "cr" | "gr" | "admin";
          status?: "active" | "removed";
          joined_at?: string;
          updated_at?: string;
        };
        Update: {
          role?: "student" | "teacher" | "cr" | "gr" | "admin";
          status?: "active" | "removed";
          updated_at?: string;
        };
        Relationships: [];
      };
      assignments: {
        Row: {
          notify_on_create: boolean;
          id: string;
          class_id: string;
          author_id: string;
          title: string;
          course: string;
          category: "assignment" | "quiz" | "lab" | "project" | "exam";
          due_at: string;
          instructions: string;
          portal_url: string | null;
          lifecycle: "active" | "cancelled";
          cancelled_by: string | null;
          cancelled_at: string | null;
          scheduling_revision: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          notify_on_create?: boolean;
          id?: string;
          class_id: string;
          author_id: string;
          title: string;
          course: string;
          category: "assignment" | "quiz" | "lab" | "project" | "exam";
          due_at: string;
          instructions?: string;
          portal_url?: string | null;
          lifecycle?: "active" | "cancelled";
          cancelled_by?: string | null;
          cancelled_at?: string | null;
          scheduling_revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          course?: string;
          category?: "assignment" | "quiz" | "lab" | "project" | "exam";
          due_at?: string;
          instructions?: string;
          portal_url?: string | null;
          lifecycle?: "active" | "cancelled";
          cancelled_by?: string | null;
          cancelled_at?: string | null;
          scheduling_revision?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_task_status: {
        Row: {
          id: string;
          user_id: string;
          assignment_id: string;
          is_done: boolean;
          completed_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          assignment_id: string;
          is_done: boolean;
          completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          is_done?: boolean;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          platform: string | null;
          timezone: string | null;
          is_active: boolean;
          last_seen_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          platform?: string | null;
          timezone?: string | null;
          is_active?: boolean;
          last_seen_at?: string;
          created_at?: string;
        };
        Update: {
          is_active?: boolean;
          last_seen_at?: string;
          timezone?: string | null;
        };
        Relationships: [];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          email_digest_enabled: boolean;
          digest_frequency: "daily" | "urgent_only";
          remind_48h: boolean;
          remind_24h: boolean;
          remind_2h: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email_digest_enabled?: boolean;
          digest_frequency?: "daily" | "urgent_only";
          remind_48h?: boolean;
          remind_24h?: boolean;
          remind_2h?: boolean;
          updated_at?: string;
        };
        Update: {
          email_digest_enabled?: boolean;
          digest_frequency?: "daily" | "urgent_only";
          remind_48h?: boolean;
          remind_24h?: boolean;
          remind_2h?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      notification_jobs: {
        Row: {
          id: string;
          assignment_id: string;
          class_id: string;
          event_type:
            | "created"
            | "updated"
            | "cancelled"
            | "reminder_48h"
            | "reminder_24h"
            | "reminder_2h"
            | "digest";
          scheduling_revision: number;
          dedupe_key: string;
          status: "pending" | "claimed" | "sent" | "failed" | "skipped";
          attempts: number;
          scheduled_for: string;
          claimed_at: string | null;
          completed_at: string | null;
          last_error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          assignment_id: string;
          class_id: string;
          event_type:
            | "created"
            | "updated"
            | "cancelled"
            | "reminder_48h"
            | "reminder_24h"
            | "reminder_2h"
            | "digest";
          scheduling_revision: number;
          dedupe_key: string;
          status?: "pending" | "claimed" | "sent" | "failed" | "skipped";
          attempts?: number;
          scheduled_for?: string;
          claimed_at?: string | null;
          completed_at?: string | null;
          last_error?: string | null;
          created_at?: string;
        };
        Update: {
          status?: "pending" | "claimed" | "sent" | "failed" | "skipped";
          attempts?: number;
          claimed_at?: string | null;
          completed_at?: string | null;
          last_error?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
