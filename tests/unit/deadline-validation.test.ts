import { describe, expect, it } from "vitest";
import { validateDeadlineInput } from "@/lib/validation/assignments";
import { inviteCodeSchema, normalizeInviteCode } from "@/lib/validation/classes";

describe("validateDeadlineInput", () => {
  const fixedNow = new Date("2027-03-10T08:00:00.000Z").getTime();

  it("accepts a valid deadline including exam category and https URL", () => {
    const result = validateDeadlineInput(
      {
        title: "Midterm Exam: Algorithms",
        course: "CS-301 Algorithms",
        category: "exam",
        dueAt: "2027-03-15T10:30:00.000Z",
        instructions: "Bring your student ID and calculator.",
        portalUrl: "https://lms.nu.edu.pk/cs301/midterm",
        notifyImmediately: true,
      },
      { nowMs: fixedNow }
    );

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.category).toBe("exam");
      expect(result.data.portalUrl).toBe("https://lms.nu.edu.pk/cs301/midterm");
    }
  });

  it("rejects due dates in the past or equal to now", () => {
    const result = validateDeadlineInput(
      {
        title: "Quiz 2: Graphs",
        course: "CS-301 Algorithms",
        category: "quiz",
        dueAt: "2027-03-09T12:00:00.000Z",
        instructions: "",
        portalUrl: "",
        notifyImmediately: true,
      },
      { nowMs: fixedNow }
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.dueAt).toMatch(/future/i);
    }
  });

  it("rejects instructions longer than 1,000 characters", () => {
    const result = validateDeadlineInput(
      {
        title: "Project Deliverable",
        course: "CS-305 Software Eng.",
        category: "project",
        dueAt: "2027-03-12T12:00:00.000Z",
        instructions: "a".repeat(1001),
        portalUrl: "",
        notifyImmediately: false,
      },
      { nowMs: fixedNow }
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.instructions).toMatch(/1,000/);
    }
  });

  it("rejects non-HTTPS portal URLs such as javascript: or http:", () => {
    const jsResult = validateDeadlineInput(
      {
        title: "Lab 5: SQL Joins",
        course: "CS-304 Database Systems",
        category: "lab",
        dueAt: "2027-03-12T12:00:00.000Z",
        instructions: "",
        portalUrl: "javascript:alert(1)",
        notifyImmediately: true,
      },
      { nowMs: fixedNow }
    );
    expect(jsResult.success).toBe(false);

    const httpResult = validateDeadlineInput(
      {
        title: "Lab 5: SQL Joins",
        course: "CS-304 Database Systems",
        category: "lab",
        dueAt: "2027-03-12T12:00:00.000Z",
        instructions: "",
        portalUrl: "http://lms.nu.edu.pk/lab5",
        notifyImmediately: true,
      },
      { nowMs: fixedNow }
    );
    expect(httpResult.success).toBe(false);
  });
});

describe("inviteCodeSchema", () => {
  it("normalizes lowercase/hyphenated input to 8-12 alphanumeric uppercase", () => {
    expect(normalizeInviteCode(" bscs-5a2027 ")).toBe("BSCS5A2027");
    const parsed = inviteCodeSchema.safeParse("bscs-5a-2027");
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toBe("BSCS5A2027");
    }
  });

  it("rejects codes shorter than 8 characters", () => {
    const parsed = inviteCodeSchema.safeParse("BSCS5A");
    expect(parsed.success).toBe(false);
  });
});
