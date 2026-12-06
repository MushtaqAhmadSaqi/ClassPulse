import { z } from "zod";

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url("Valid push endpoint is required"),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  platform: z.string().max(60).optional(),
  timezone: z.string().max(60).optional(),
});

export const notificationPreferencesSchema = z.object({
  emailDigestEnabled: z.boolean(),
  digestFrequency: z.enum(["daily", "urgent_only"]).default("daily"),
  remind48h: z.boolean().default(true),
  remind24h: z.boolean().default(true),
  remind2h: z.boolean().default(true),
});
