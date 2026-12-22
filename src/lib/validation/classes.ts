import { z } from "zod";
import { USER_ROLES } from "@/lib/permissions";

export const inviteCodeSchema = z
  .string()
  .trim()
  .transform((val) => val.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .refine((val) => /^[A-Z0-9]{8,12}$/.test(val), {
    message: "Invite code must be 8–12 letters and numbers (e.g., BSCS5A2027).",
  });

export const createClassSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Class name is required (e.g., BSCS-5A)")
    .max(40, "Class name must be 40 characters or fewer"),
  department: z
    .string()
    .trim()
    .min(2, "Department is required")
    .max(60, "Department must be 60 characters or fewer"),
  semester: z
    .string()
    .trim()
    .min(3, "Semester is required (e.g., Spring 2027)")
    .max(40, "Semester must be 40 characters or fewer"),
});

export const userRoleSchema = z.enum(USER_ROLES);

export const updateMemberRoleSchema = z.object({
  role: userRoleSchema,
});

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function generateInviteCode(className: string): string {
  const prefix = className
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6)
    .padEnd(4, "C");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const needed = Math.max(4, 10 - prefix.length);
  for (let i = 0; i < needed; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`.slice(0, 10);
}
