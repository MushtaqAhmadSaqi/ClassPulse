import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatDueDatePKT,
  getEligibleReminderTiers,
  getUrgencyBand,
  isWithinReminderScanWindow,
} from "@/lib/dates";
import {
  planFutureReminderJobs,
  scanDueReminderJobs,
} from "@/lib/server/notificationJobs";

describe("urgency bands and formatting", () => {
  const now = new Date("2027-03-10T09:00:00.000Z").getTime();
  const hr = 60 * 60 * 1000;

  it("classifies < 2h, 2h-24h, 24h-48h, >= 48h, and past accurately", () => {
    expect(getUrgencyBand(new Date(now - 5 * 60_000).toISOString(), now)).toBe("past");
    expect(getUrgencyBand(new Date(now + 1.5 * hr).toISOString(), now)).toBe("critical");
    expect(getUrgencyBand(new Date(now + 2 * hr).toISOString(), now)).toBe("soon");
    expect(getUrgencyBand(new Date(now + 23.9 * hr).toISOString(), now)).toBe("soon");
    expect(getUrgencyBand(new Date(now + 24 * hr).toISOString(), now)).toBe("upcoming");
    expect(getUrgencyBand(new Date(now + 48 * hr).toISOString(), now)).toBe("later");
  });

  it("formats countdown labels and PKT timestamps", () => {
    expect(formatCountdown(new Date(now + 90 * 60_000).toISOString(), now)).toBe(
      "Due in 1h 30m"
    );
    expect(formatCountdown(new Date(now + 19 * hr).toISOString(), now)).toBe(
      "Due in 19h"
    );
    expect(formatCountdown(new Date(now - 1000).toISOString(), now)).toBe("Past");

    const pkt = formatDueDatePKT("2027-03-10T10:30:00.000Z");
    expect(pkt).toContain("PKT");
    expect(pkt).toContain("3:30 PM");
  });
});

describe("reminder scheduling and scan windows", () => {
  const now = new Date("2027-03-10T09:00:00.000Z").getTime();
  const hr = 60 * 60 * 1000;

  it("only plans future reminder tiers when lead time is short", () => {
    const dueIn18h = new Date(now + 18 * hr).toISOString();
    expect(getEligibleReminderTiers(dueIn18h, now)).toEqual([2]);

    const jobs = planFutureReminderJobs(
      {
        id: "dl-1",
        classId: "class-1",
        dueAt: dueIn18h,
        schedulingRevision: 2,
        lifecycle: "active",
      },
      now
    );
    expect(jobs).toHaveLength(1);
    expect(jobs[0].dedupeKey).toBe("dl-1:reminder_2h:rev2");
  });

  it("matches strict [threshold, threshold + 15m) scan windows and skips cancelled items", () => {
    const dueAt = new Date(now + 24 * hr - 5 * 60_000).toISOString(); // 23h55m away -> 5m past 24h threshold
    expect(isWithinReminderScanWindow(dueAt, 24, now, 15)).toBe(true);
    expect(isWithinReminderScanWindow(dueAt, 48, now, 15)).toBe(false);

    const scanned = scanDueReminderJobs(
      [
        {
          id: "dl-active",
          classId: "c1",
          dueAt,
          schedulingRevision: 1,
          lifecycle: "active",
        },
        {
          id: "dl-cancelled",
          classId: "c1",
          dueAt,
          schedulingRevision: 1,
          lifecycle: "cancelled",
        },
      ],
      now,
      15
    );

    expect(scanned).toHaveLength(1);
    expect(scanned[0].assignmentId).toBe("dl-active");
    expect(scanned[0].eventType).toBe("reminder_24h");
  });
});
