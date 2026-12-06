import {
  getEligibleReminderTiers,
  isWithinReminderScanWindow,
  REMINDER_TIERS_HOURS,
  type ReminderTierHours,
} from "@/lib/dates";
import type { Deadline } from "@/types";

export interface PlannedNotificationJob {
  assignmentId: string;
  classId: string;
  eventType: "reminder_48h" | "reminder_24h" | "reminder_2h";
  schedulingRevision: number;
  dedupeKey: string;
}

export function tierToEventType(
  tierHours: ReminderTierHours
): PlannedNotificationJob["eventType"] {
  if (tierHours === 48) return "reminder_48h";
  if (tierHours === 24) return "reminder_24h";
  return "reminder_2h";
}

export function buildDedupeKey(
  assignmentId: string,
  eventType: string,
  revision: number
): string {
  return `${assignmentId}:${eventType}:rev${revision}`;
}

/**
 * Computes future-only reminder tiers when a deadline is published or rescheduled.
 * Past tiers are skipped rather than dispatched retroactively.
 */
export function planFutureReminderJobs(
  deadline: Pick<Deadline, "id" | "classId" | "dueAt" | "schedulingRevision" | "lifecycle">,
  nowMs: number = Date.now()
): PlannedNotificationJob[] {
  if (deadline.lifecycle !== "active") return [];

  return getEligibleReminderTiers(deadline.dueAt, nowMs).map((tier) => {
    const eventType = tierToEventType(tier);
    return {
      assignmentId: deadline.id,
      classId: deadline.classId,
      eventType,
      schedulingRevision: deadline.schedulingRevision,
      dedupeKey: buildDedupeKey(
        deadline.id,
        eventType,
        deadline.schedulingRevision
      ),
    };
  });
}

/**
 * Evaluates which active deadlines fall inside the strict 15-minute scan window
 * [threshold, threshold + 15m) for any reminder tier.
 */
export function scanDueReminderJobs(
  deadlines: Array<
    Pick<Deadline, "id" | "classId" | "dueAt" | "schedulingRevision" | "lifecycle">
  >,
  scanTimeMs: number = Date.now(),
  windowMinutes = 15
): PlannedNotificationJob[] {
  const jobs: PlannedNotificationJob[] = [];

  for (const deadline of deadlines) {
    if (deadline.lifecycle !== "active") continue;
    for (const tier of REMINDER_TIERS_HOURS) {
      if (isWithinReminderScanWindow(deadline.dueAt, tier, scanTimeMs, windowMinutes)) {
        const eventType = tierToEventType(tier);
        jobs.push({
          assignmentId: deadline.id,
          classId: deadline.classId,
          eventType,
          schedulingRevision: deadline.schedulingRevision,
          dedupeKey: buildDedupeKey(
            deadline.id,
            eventType,
            deadline.schedulingRevision
          ),
        });
      }
    }
  }

  return jobs;
}
