import { formatDueDatePKT } from "@/lib/dates";
import type { Deadline } from "@/types";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export function buildNotificationPayload(
  eventType:
    | "created"
    | "updated"
    | "cancelled"
    | "reminder_48h"
    | "reminder_24h"
    | "reminder_2h",
  deadline: Pick<Deadline, "id" | "title" | "course" | "dueAt">
): PushNotificationPayload {
  const url = `/dashboard/deadlines/${deadline.id}`;
  const dueFormatted = formatDueDatePKT(deadline.dueAt);

  switch (eventType) {
    case "created":
      return {
        title: `New deadline · ${deadline.title}`,
        body: `${deadline.course} · Due ${dueFormatted}`,
        url,
        tag: `cp-create-${deadline.id}`,
      };
    case "updated":
      return {
        title: `Rescheduled · ${deadline.title}`,
        body: `${deadline.course} · Now due ${dueFormatted}`,
        url,
        tag: `cp-update-${deadline.id}`,
      };
    case "cancelled":
      return {
        title: `Cancelled · ${deadline.title}`,
        body: `${deadline.course} was cancelled. No submission needed.`,
        url,
        tag: `cp-cancel-${deadline.id}`,
      };
    case "reminder_48h":
      return {
        title: `Due in 48 hours · ${deadline.title}`,
        body: `${deadline.course} · ${dueFormatted}`,
        url,
        tag: `cp-r48-${deadline.id}`,
      };
    case "reminder_24h":
      return {
        title: `Due in 24 hours · ${deadline.title}`,
        body: `${deadline.course} · ${dueFormatted}`,
        url,
        tag: `cp-r24-${deadline.id}`,
      };
    case "reminder_2h":
      return {
        title: `Due in 2 hours · ${deadline.title}`,
        body: `${deadline.course} · ${dueFormatted}`,
        url,
        tag: `cp-r2-${deadline.id}`,
      };
  }
}
