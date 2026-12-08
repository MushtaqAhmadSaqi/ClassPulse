import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";
import { buildNotificationPayload } from "@/lib/server/notificationHelper";
import {
  buildDigestEmailHtml,
  buildNotificationEmailContent,
  sendEmail,
} from "@/lib/server/email";
import { sendWebPushMessage } from "@/lib/server/webPush";

type JobEventType =
  | "created"
  | "updated"
  | "cancelled"
  | "reminder_48h"
  | "reminder_24h"
  | "reminder_2h"
  | "digest";

interface NotificationPrefRow {
  user_id: string;
  email_digest_enabled: boolean;
  remind_48h: boolean;
  remind_24h: boolean;
  remind_2h: boolean;
}

export interface DispatchSummary {
  claimed: number;
  sent: number;
  failed: number;
  skipped: number;
  mode?: "local";
  error?: string;
}

function isTierEnabled(
  eventType: JobEventType,
  pref: NotificationPrefRow | undefined
): boolean {
  if (!pref) return true;
  if (eventType === "reminder_48h") return pref.remind_48h;
  if (eventType === "reminder_24h") return pref.remind_24h;
  if (eventType === "reminder_2h") return pref.remind_2h;
  return true;
}

export async function dispatchPendingNotificationJobs(options?: {
  assignmentId?: string;
  limit?: number;
}): Promise<DispatchSummary> {
  const worker = createSupabaseWorkerClient();
  if (!worker) {
    return {
      claimed: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      mode: "local",
    };
  }

  const nowIso = new Date().toISOString();
  let query = worker
    .from("notification_jobs")
    .select("id, assignment_id, class_id, event_type, attempts, scheduling_revision")
    .eq("status", "pending")
    .lte("scheduled_for", nowIso);

  if (options?.assignmentId) {
    query = query.eq("assignment_id", options.assignmentId);
  }

  const { data: pendingJobs, error: fetchError } = await query.limit(
    options?.limit ?? 25
  );

  if (fetchError) {
    return {
      claimed: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      error: fetchError.message,
    };
  }

  const jobs = pendingJobs ?? [];
  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  for (const job of jobs) {
    const { data: claimed, error: claimError } = await worker
      .from("notification_jobs")
      .update({
        status: "claimed",
        claimed_at: new Date().toISOString(),
        attempts: (job.attempts ?? 0) + 1,
      })
      .eq("id", job.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (claimError || !claimed) continue;

    const eventType = job.event_type as JobEventType;

    const [{ data: assignment }, { data: cohort }, { data: members }] =
      await Promise.all([
        worker
          .from("assignments")
          .select("id, title, course, due_at, lifecycle, scheduling_revision")
          .eq("id", job.assignment_id)
          .maybeSingle(),
        worker
          .from("classes")
          .select("id, name, status")
          .eq("id", job.class_id)
          .maybeSingle(),
        worker
          .from("class_members")
          .select("user_id, users!inner(id, email)")
          .eq("class_id", job.class_id)
          .eq("status", "active"),
      ]);

    if (
      !assignment ||
      !cohort ||
      cohort.status !== "active" ||
      assignment.scheduling_revision !== job.scheduling_revision ||
      (assignment.lifecycle === "cancelled" && eventType !== "cancelled")
    ) {
      await worker
        .from("notification_jobs")
        .update({
          status: "skipped",
          completed_at: new Date().toISOString(),
          last_error: "Assignment missing or cancelled",
        })
        .eq("id", job.id);
      skippedCount += 1;
      continue;
    }

    const memberRows = members ?? [];
    const userIds = memberRows.map((m) => m.user_id);

    if (userIds.length === 0) {
      await worker
        .from("notification_jobs")
        .update({
          status: "skipped",
          completed_at: new Date().toISOString(),
          last_error: "No active class members",
        })
        .eq("id", job.id);
      skippedCount += 1;
      continue;
    }

    const [{ data: prefs }, { data: pushSubs }] = await Promise.all([
      worker
        .from("notification_preferences")
        .select("user_id, email_digest_enabled, remind_48h, remind_24h, remind_2h")
        .in("user_id", userIds),
      worker
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth")
        .in("user_id", userIds)
        .eq("is_active", true),
    ]);

    const prefByUser = new Map<string, NotificationPrefRow>(
      (prefs ?? []).map((p) => [p.user_id, p as NotificationPrefRow])
    );

    let deliveriesSucceeded = 0;
    let deliveriesAttempted = 0;
    const errors: string[] = [];

    const deadlineSummary = {
      id: assignment.id,
      title: assignment.title,
      course: assignment.course,
      dueAt: assignment.due_at,
    };

    if (eventType !== "digest") {
      const pushPayload = buildNotificationPayload(eventType, deadlineSummary);
      const eligibleSubs = (pushSubs ?? []).filter((sub) =>
        isTierEnabled(eventType, prefByUser.get(sub.user_id))
      );
      deliveriesAttempted += eligibleSubs.length;

      const pushResults = await Promise.all(
        eligibleSubs.map(async (sub) => {
          const result = await sendWebPushMessage(
            sub.endpoint,
            { p256dh: sub.p256dh, auth: sub.auth },
            pushPayload
          );
          if (!result.delivered && result.expired) {
            await worker
              .from("push_subscriptions")
              .update({ is_active: false })
              .eq("id", sub.id);
          }
          return result;
        })
      );

      for (const result of pushResults) {
        if (result.delivered) {
          deliveriesSucceeded += 1;
        } else if (result.reason) {
          errors.push(result.reason);
        }
      }
    }

    if (process.env.RESEND_API_KEY?.trim()) {
      const emailRecipients = memberRows
        .filter((m) => {
          const pref = prefByUser.get(m.user_id);
          const emailEnabled = pref ? pref.email_digest_enabled : true;
          return emailEnabled && isTierEnabled(eventType, pref);
        })
        .map((m) => {
          const userRecord = m.users as unknown as { email?: string } | null;
          return userRecord?.email ?? "";
        })
        .filter(Boolean);

      const cohortName = cohort?.name ?? "Your class";

      if (emailRecipients.length > 0) {
        const emailContent =
          eventType === "digest"
            ? {
                subject: `[ClassPulse] Upcoming deadline digest — ${cohortName}`,
                html: buildDigestEmailHtml(cohortName, [deadlineSummary]),
              }
            : buildNotificationEmailContent(eventType, deadlineSummary, cohortName);

        deliveriesAttempted += emailRecipients.length;
        const emailResults = await Promise.all(
          emailRecipients.map((recipient) =>
            sendEmail({
              to: recipient,
              subject: emailContent.subject,
              html: emailContent.html,
            })
          )
        );
        for (const emailResult of emailResults) {
          if (emailResult.sent) {
            deliveriesSucceeded += 1;
          } else if (emailResult.reason) {
            errors.push(emailResult.reason);
          }
        }
      }
    }

    if (deliveriesAttempted === 0) {
      await worker
        .from("notification_jobs")
        .update({
          status: "skipped",
          completed_at: new Date().toISOString(),
          last_error: "No eligible push or email recipients",
        })
        .eq("id", job.id);
      skippedCount += 1;
    } else if (deliveriesSucceeded > 0) {
      await worker
        .from("notification_jobs")
        .update({
          status: "sent",
          completed_at: new Date().toISOString(),
          last_error: errors[0] ?? null,
        })
        .eq("id", job.id);
      sentCount += 1;
    } else {
      await worker
        .from("notification_jobs")
        .update({
          status: "failed",
          completed_at: new Date().toISOString(),
          last_error: errors[0] ?? "All delivery attempts failed",
        })
        .eq("id", job.id);
      failedCount += 1;
    }
  }

  return {
    claimed: jobs.length,
    sent: sentCount,
    failed: failedCount,
    skipped: skippedCount,
  };
}
