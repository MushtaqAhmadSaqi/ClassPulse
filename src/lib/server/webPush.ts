import type { PushNotificationPayload } from "@/lib/server/notificationHelper";
import * as webpush from "web-push";

export interface PushSendResult {
  delivered: boolean;
  expired?: boolean;
  reason?: string;
}

export async function sendWebPushMessage(
  endpoint: string,
  keys: { p256dh: string; auth: string },
  payload: PushNotificationPayload
): Promise<PushSendResult> {
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return {
      delivered: false,
      reason: "VAPID keys not configured in environment",
    };
  }
  if (!endpoint.startsWith("https://")) {
    return { delivered: false, expired: true, reason: "Invalid endpoint" };
  }
  try {
    const result = await webpush.sendNotification({ endpoint, keys }, JSON.stringify(payload), {
      vapidDetails: { subject: process.env.VAPID_SUBJECT ?? "mailto:admin@classpulse.app",
        publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
      TTL: 3600, timeout: 10_000,
    });
    return { delivered: result.statusCode >= 200 && result.statusCode < 300 };
  } catch (error) {
    const statusCode = typeof error === "object" && error && "statusCode" in error ? error.statusCode : undefined;
    return { delivered: false, expired: statusCode === 404 || statusCode === 410,
      reason: error instanceof Error ? error.message : "Push delivery failed" };
  }
}
