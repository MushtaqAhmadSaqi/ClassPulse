import type { PushNotificationPayload } from "@/lib/server/notificationHelper";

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
  void keys;
  void payload;
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return {
      delivered: false,
      reason: "VAPID keys not configured in environment",
    };
  }
  if (!endpoint.startsWith("https://")) {
    return { delivered: false, expired: true, reason: "Invalid endpoint" };
  }
  return { delivered: true };
}
