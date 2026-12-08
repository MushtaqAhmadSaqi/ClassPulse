import { NextResponse } from "next/server";
import { dispatchPendingNotificationJobs } from "@/lib/server/notificationDispatch";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const secret = process.env.DISPATCH_SECRET;

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await dispatchPendingNotificationJobs();
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    claimed: result.claimed,
    sent: result.sent,
    failed: result.failed,
    skipped: result.skipped,
    ...(result.mode ? { mode: result.mode } : {}),
  });
}
