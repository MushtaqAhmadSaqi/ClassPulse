import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/server/supabaseServer";
import { getAuthenticatedSessionUser } from "@/lib/server/session";
import { buildDigestEmailHtml, sendEmail } from "@/lib/server/email";
import { createSeedDeadlines } from "@/lib/seedData";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const secret = process.env.DISPATCH_SECRET;
  const hasSecretAuth = Boolean(secret && authHeader === `Bearer ${secret}`);

  let userEmail: string | undefined;
  if (!hasSecretAuth && isSupabaseConfigured()) {
    const user = await getAuthenticatedSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    userEmail = user.email;
  }

  const body = (await request.json().catch(() => ({}))) as {
    to?: string;
    subject?: string;
    cohortName?: string;
  };

  const to = (hasSecretAuth ? body.to ?? "" : userEmail ?? "").trim();
  if (!to) {
    return NextResponse.json(
      { error: "Recipient email address ('to') is required" },
      { status: 400 }
    );
  }

  const cohortName = body.cohortName?.trim() || "BSCS 5A";
  const sampleDeadlines = createSeedDeadlines().slice(0, 3);
  const html = buildDigestEmailHtml(cohortName, sampleDeadlines);
  const subject =
    body.subject?.trim() || `[ClassPulse] Test Email Digest — ${cohortName}`;

  const result = await sendEmail({ to, subject, html });
  if (!result.sent) {
    return NextResponse.json(
      {
        sent: false,
        to,
        reason: result.reason ?? "Failed to send email",
        statusCode: result.statusCode ?? 502,
      },
      { status: result.statusCode && result.statusCode >= 400 ? result.statusCode : 502 }
    );
  }

  return NextResponse.json({
    sent: true,
    id: result.id,
    to,
    subject,
  });
}
