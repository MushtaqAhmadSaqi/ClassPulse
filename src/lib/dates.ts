import type { AssessmentCategory, Deadline, UrgencyBand } from "@/types";

export const PKT_TIMEZONE = "Asia/Karachi";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const REMINDER_TIERS_HOURS = [48, 24, 2] as const;
export type ReminderTierHours = (typeof REMINDER_TIERS_HOURS)[number];

/**
 * Classifies a deadline into one of the semantic urgency bands from the Stitch design system:
 * - past: < 0ms
 * - critical (Rose): < 2h
 * - soon (Amber): 2h to < 24h
 * - upcoming (Blue): 24h to < 48h
 * - later (Slate): >= 48h
 */
export function getUrgencyBand(dueAtIso: string, nowMs: number = Date.now()): UrgencyBand {
  const diffMs = new Date(dueAtIso).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return "past";
  }
  if (diffMs < 2 * HOUR_MS) {
    return "critical";
  }
  if (diffMs < 24 * HOUR_MS) {
    return "soon";
  }
  if (diffMs < 48 * HOUR_MS) {
    return "upcoming";
  }
  return "later";
}

/**
 * Formats a concise human-readable countdown matching Stitch copy:
 * e.g., "Due in 1h 30m", "Due in 19h", "Due in 2d 4h", "Past"
 */
export function formatCountdown(dueAtIso: string, nowMs: number = Date.now()): string {
  const diffMs = new Date(dueAtIso).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return "Past";
  }

  const totalMinutes = Math.max(1, Math.floor(diffMs / 60_000));
  if (totalMinutes < 60) {
    return `Due in ${totalMinutes}m`;
  }

  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;

  if (totalHours < 24) {
    if (totalHours < 6 && remMinutes > 0) {
      return `Due in ${totalHours}h ${remMinutes}m`;
    }
    return `Due in ${totalHours}h`;
  }

  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days < 7 && remHours > 0) {
    return `Due in ${days}d ${remHours}h`;
  }
  return `Due in ${days}d`;
}

/**
 * Formats a timestamp in PKT matching the Stitch design specification:
 * e.g., "Wed, 10 Mar at 3:30 PM PKT"
 */
export function formatDueDatePKT(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Invalid date";

  const datePart = new Intl.DateTimeFormat("en-GB", {
    timeZone: PKT_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);

  const timePart = new Intl.DateTimeFormat("en-US", {
    timeZone: PKT_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return `${datePart} at ${timePart} PKT`;
}

export function formatShortDateTimePKT(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown time";

  const dayPart = new Intl.DateTimeFormat("en-GB", {
    timeZone: PKT_TIMEZONE,
    day: "numeric",
    month: "short",
  }).format(date);

  const timePart = new Intl.DateTimeFormat("en-US", {
    timeZone: PKT_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return `${dayPart} · ${timePart} PKT`;
}

/**
 * Groups upcoming deadlines into relative sections ("Today", "Tomorrow", "This week", "Later")
 * evaluated in PKT calendar days.
 */
export function getRelativeGroup(
  dueAtIso: string,
  nowMs: number = Date.now()
): "Today" | "Tomorrow" | "This week" | "Later" {
  const pktDateKey = (ms: number) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: PKT_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(ms));

  const dueMs = new Date(dueAtIso).getTime();
  const dueKey = pktDateKey(dueMs);
  const todayKey = pktDateKey(nowMs);
  const tomorrowKey = pktDateKey(nowMs + DAY_MS);

  if (dueKey <= todayKey) return "Today";
  if (dueKey === tomorrowKey) return "Tomorrow";
  if (dueMs - nowMs <= 7 * DAY_MS) return "This week";
  return "Later";
}

/**
 * Formats group headings with an explicit calendar date for Today and Tomorrow in PKT.
 */
export function formatRelativeGroupHeader(
  group: "Today" | "Tomorrow" | "This week" | "Later",
  nowMs: number = Date.now()
): string {
  if (group !== "Today" && group !== "Tomorrow") return group;
  const targetMs = group === "Today" ? nowMs : nowMs + DAY_MS;
  const datePart = new Intl.DateTimeFormat("en-GB", {
    timeZone: PKT_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(targetMs));
  return `${group} · ${datePart}`;
}

/**
 * Computes which 48h/24h/2h reminder tiers remain in the future for a given due date.
 */
export function getEligibleReminderTiers(
  dueAtIso: string,
  nowMs: number = Date.now()
): ReminderTierHours[] {
  const dueMs = new Date(dueAtIso).getTime();
  if (Number.isNaN(dueMs)) return [];
  return REMINDER_TIERS_HOURS.filter((hours) => dueMs - hours * HOUR_MS > nowMs);
}

/**
 * Checks whether a given reminder threshold falls inside the strict 15-minute scan window
 * [threshold, threshold + 15m).
 */
export function isWithinReminderScanWindow(
  dueAtIso: string,
  tierHours: ReminderTierHours,
  scanTimeMs: number,
  windowMinutes = 15
): boolean {
  const dueMs = new Date(dueAtIso).getTime();
  if (Number.isNaN(dueMs)) return false;
  const thresholdMs = dueMs - tierHours * HOUR_MS;
  return scanTimeMs >= thresholdMs && scanTimeMs < thresholdMs + windowMinutes * 60_000;
}

export function toPKTDateInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PKT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function toPKTTimeInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: PKT_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const h = parts.find((p) => p.type === "hour")?.value ?? "23";
  const m = parts.find((p) => p.type === "minute")?.value ?? "59";
  return `${h}:${m}`;
}

/**
 * Combines YYYY-MM-DD and HH:MM entered as PKT (+05:00) into an ISO UTC string.
 */
export function combinePKTDateTimeToIso(dateStr: string, timeStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return null;
  }
  const isoCandidate = `${dateStr}T${timeStr}:00+05:00`;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function formatCategoryLabel(category: AssessmentCategory): string {
  switch (category) {
    case "assignment":
      return "Assignment";
    case "quiz":
      return "Quiz";
    case "lab":
      return "Lab";
    case "project":
      return "Project";
    case "exam":
      return "Exam";
  }
}

export function getUrgencyBadgeClasses(band: UrgencyBand): string {
  switch (band) {
    case "critical":
      return "bg-urgency-critical-bg text-urgency-critical-text border-urgency-critical-border";
    case "soon":
      return "bg-urgency-soon-bg text-urgency-soon-text border-urgency-soon-border";
    case "upcoming":
      return "bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border";
    case "later":
    case "past":
      return "bg-urgency-later-bg text-urgency-later-text border-urgency-later-border";
  }
}

/**
 * Generates an RFC-5545 .ics calendar payload for downloading a deadline reminder.
 */
export function buildIcsCalendarFile(deadline: Deadline, cohortName: string): string {
  const start = new Date(deadline.dueAt);
  const end = new Date(start.getTime() + 30 * 60_000);
  const formatIcsDate = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const escapeText = (value: string) =>
    value
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");

  const descLines = [
    `${cohortName} · ${deadline.course}`,
    deadline.instructions,
    deadline.portalUrl ? `Course portal: ${deadline.portalUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ClassPulse//Deadlines//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${deadline.id}@classpulse.app`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeText(`[${formatCategoryLabel(deadline.category)}] ${deadline.title}`)}`,
    `DESCRIPTION:${escapeText(descLines)}`,
    deadline.portalUrl ? `URL:${deadline.portalUrl}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}
