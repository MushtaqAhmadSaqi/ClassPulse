import { formatDueDatePKT } from "@/lib/dates";
import type { Deadline } from "@/types";

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

export interface EmailSendResult {
  sent: boolean;
  id?: string;
  statusCode?: number;
  reason?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildDigestEmailHtml(
  cohortName: string,
  deadlines: Pick<Deadline, "title" | "course" | "dueAt">[]
): string {
  const items = deadlines
    .map(
      (d) =>
        `<li><strong>${escapeHtml(d.title)}</strong> (${escapeHtml(d.course)}) — ${escapeHtml(formatDueDatePKT(d.dueAt))}</li>`
    )
    .join("");

  return `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #172033; max-width: 560px; line-height: 1.5;">
      <h2 style="margin: 0 0 12px;">Upcoming deadlines for ${escapeHtml(cohortName)}</h2>
      <ul style="padding-left: 20px; margin: 0;">${items || "<li>No upcoming deadlines right now.</li>"}</ul>
    </div>
  `.trim();
}

export function buildNotificationEmailContent(
  eventType:
    | "created"
    | "updated"
    | "cancelled"
    | "reminder_48h"
    | "reminder_24h"
    | "reminder_2h",
  deadline: Pick<Deadline, "id" | "title" | "course" | "dueAt">,
  cohortName = "Your class"
): { subject: string; html: string; text: string } {
  const dueFormatted = formatDueDatePKT(deadline.dueAt);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const detailUrl = `${appUrl}/dashboard/deadlines/${deadline.id}`;

  const headingByEvent: Record<typeof eventType, string> = {
    created: `New deadline: ${deadline.title}`,
    updated: `Rescheduled: ${deadline.title}`,
    cancelled: `Cancelled: ${deadline.title}`,
    reminder_48h: `Due in 48 hours: ${deadline.title}`,
    reminder_24h: `Due in 24 hours: ${deadline.title}`,
    reminder_2h: `Due in 2 hours: ${deadline.title}`,
  };

  const subject = `[ClassPulse] ${headingByEvent[eventType]}`;
  const summaryLine =
    eventType === "cancelled"
      ? `${deadline.course} was cancelled. No submission is needed.`
      : `${deadline.course} — Due ${dueFormatted}`;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #172033; max-width: 560px; line-height: 1.5;">
      <p style="font-size: 12px; color: #64748b; margin: 0 0 6px;">${escapeHtml(cohortName)}</p>
      <h2 style="margin: 0 0 8px;">${escapeHtml(headingByEvent[eventType])}</h2>
      <p style="margin: 0 0 16px;">${escapeHtml(summaryLine)}</p>
      <a href="${escapeHtml(detailUrl)}" style="display: inline-block; padding: 10px 16px; background: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">View in ClassPulse</a>
    </div>
  `.trim();

  const text = `${cohortName}\n${headingByEvent[eventType]}\n${summaryLine}\n${detailUrl}`;
  return { subject, html, text };
}

export async function sendEmail(input: SendEmailInput): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      sent: false,
      reason: "RESEND_API_KEY is not configured",
    };
  }

  const from =
    process.env.EMAIL_FROM?.trim() || "ClassPulse <onboarding@resend.dev>";

  const recipients = Array.isArray(input.to) ? input.to : [input.to];
  const cleanedRecipients = recipients.map((r) => r.trim()).filter(Boolean);
  if (cleanedRecipients.length === 0) {
    return {
      sent: false,
      reason: "No recipient email address provided",
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: cleanedRecipients,
        subject: input.subject,
        html: input.html,
        ...(input.text ? { text: input.text } : {}),
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      name?: string;
    };

    if (!response.ok) {
      return {
        sent: false,
        statusCode: response.status,
        reason: data.message ?? `Resend API error (${response.status})`,
      };
    }

    return {
      sent: true,
      id: data.id,
      statusCode: response.status,
    };
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : "Failed to call Resend API",
    };
  }
}
