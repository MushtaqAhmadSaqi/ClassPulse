import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDigestEmailHtml,
  buildNotificationEmailContent,
  sendEmail,
} from "@/lib/server/email";

describe("email templates", () => {
  it("escapes HTML in digest emails and renders deadlines", () => {
    const html = buildDigestEmailHtml("BSCS <5A>", [
      {
        title: "Lab <script>alert(1)</script>",
        course: "CS-301",
        dueAt: "2027-03-10T10:30:00.000Z",
      },
    ]);

    expect(html).toContain("BSCS &lt;5A&gt;");
    expect(html).toContain("Lab &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("builds reminder and cancellation email content with detail link", () => {
    const created = buildNotificationEmailContent(
      "reminder_24h",
      {
        id: "dl-123",
        title: "OS Assignment 2",
        course: "CS-302",
        dueAt: "2027-03-10T10:30:00.000Z",
      },
      "BSCS 5A"
    );

    expect(created.subject).toBe("[ClassPulse] Due in 24 hours: OS Assignment 2");
    expect(created.html).toContain("/dashboard/deadlines/dl-123");
    expect(created.text).toContain("BSCS 5A");

    const cancelled = buildNotificationEmailContent("cancelled", {
      id: "dl-123",
      title: "OS Assignment 2",
      course: "CS-302",
      dueAt: "2027-03-10T10:30:00.000Z",
    });
    expect(cancelled.html).toContain("No submission is needed.");
  });
});

describe("sendEmail via Resend", () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.EMAIL_FROM;

  afterEach(() => {
    process.env.RESEND_API_KEY = originalKey;
    process.env.EMAIL_FROM = originalFrom;
    vi.restoreAllMocks();
  });

  it("returns structured failure when RESEND_API_KEY is missing", async () => {
    delete process.env.RESEND_API_KEY;
    const result = await sendEmail({
      to: "student@example.com",
      subject: "Test",
      html: "<p>Hi</p>",
    });

    expect(result.sent).toBe(false);
    expect(result.reason).toContain("RESEND_API_KEY");
  });

  it("posts to Resend emails API and returns message id on success", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    process.env.EMAIL_FROM = "ClassPulse <notifications@classpulse.app>";

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "email_abc123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await sendEmail({
      to: "student@example.com",
      subject: "Digest",
      html: "<p>Hello</p>",
    });

    expect(result).toEqual({
      sent: true,
      id: "email_abc123",
      statusCode: 200,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
  });
});
