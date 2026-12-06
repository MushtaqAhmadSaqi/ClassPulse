import { describe, expect, it } from "vitest";
import {
  buildIcsCalendarFile,
  combinePKTDateTimeToIso,
  formatRelativeGroupHeader,
  getRelativeGroup,
  toPKTDateInputValue,
  toPKTTimeInputValue,
} from "@/lib/dates";
import type { Deadline } from "@/types";

describe("PKT date grouping and header formatting", () => {
  // 2027-03-10T09:00:00.000Z === 2027-03-10 14:00 PKT (Wednesday)
  const fixedNowMs = new Date("2027-03-10T09:00:00.000Z").getTime();

  it("formats Today and Tomorrow headings with explicit PKT calendar dates", () => {
    expect(formatRelativeGroupHeader("Today", fixedNowMs)).toBe("Today · Wed, 10 Mar");
    expect(formatRelativeGroupHeader("Tomorrow", fixedNowMs)).toBe(
      "Tomorrow · Thu, 11 Mar"
    );
    expect(formatRelativeGroupHeader("This week", fixedNowMs)).toBe("This week");
    expect(formatRelativeGroupHeader("Later", fixedNowMs)).toBe("Later");
  });

  it("evaluates PKT (+05:00) calendar day rollovers accurately", () => {
    // 2027-03-10T18:59:00.000Z === 2027-03-10 23:59 PKT -> Today
    expect(getRelativeGroup("2027-03-10T18:59:00.000Z", fixedNowMs)).toBe("Today");
    // 2027-03-10T19:30:00.000Z === 2027-03-11 00:30 PKT -> Tomorrow
    expect(getRelativeGroup("2027-03-10T19:30:00.000Z", fixedNowMs)).toBe(
      "Tomorrow"
    );
    expect(getRelativeGroup("2027-03-14T10:00:00.000Z", fixedNowMs)).toBe(
      "This week"
    );
    expect(getRelativeGroup("2027-03-25T10:00:00.000Z", fixedNowMs)).toBe("Later");
  });
});

describe("PKT date/time input round-trip and ICS export", () => {
  it("converts between ISO UTC and PKT date/time input values", () => {
    const iso = combinePKTDateTimeToIso("2027-03-10", "15:30");
    expect(iso).toBe("2027-03-10T10:30:00.000Z");
    expect(toPKTDateInputValue(iso!)).toBe("2027-03-10");
    expect(toPKTTimeInputValue(iso!)).toBe("15:30");

    expect(combinePKTDateTimeToIso("bad-date", "15:30")).toBeNull();
    expect(combinePKTDateTimeToIso("2027-03-10", "99:99")).toBeNull();
  });

  it("generates an escaped RFC-5545 .ics calendar file", () => {
    const sample: Deadline = {
      id: "dl-sample-1",
      classId: "class-bscs-5a",
      title: "Quiz 2, Graph; Traversal",
      course: "CS-301 Algorithms",
      category: "quiz",
      dueAt: "2027-03-10T10:30:00.000Z",
      instructions: "Bring ID.\nNo calculators; closed book.",
      portalUrl: "https://lms.nu.edu.pk/cs301/quiz-2",
      lifecycle: "active",
      authorId: "user-ayesha",
      authorName: "Ayesha Khan",
      authorRole: "cr",
      schedulingRevision: 1,
      notifyOnCreate: true,
      createdAt: "2027-03-01T08:00:00.000Z",
      updatedAt: "2027-03-01T08:00:00.000Z",
    };

    const ics = buildIcsCalendarFile(sample, "BSCS-5A");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:[Quiz] Quiz 2\\, Graph\\; Traversal");
    expect(ics).toContain("Bring ID.\\nNo calculators\\; closed book.");
    expect(ics).toContain("URL:https://lms.nu.edu.pk/cs301/quiz-2");
    expect(ics).toContain("END:VCALENDAR");
  });
});
