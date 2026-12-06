import { z } from "zod";
import type { AssessmentCategory } from "@/types";

export const ASSESSMENT_CATEGORIES: readonly AssessmentCategory[] = [
  "assignment",
  "quiz",
  "lab",
  "project",
  "exam",
];

export const portalUrlSchema = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const url = new URL(val);
        return url.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Course portal URL must start with https://" }
  );

export const baseDeadlineSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be 120 characters or fewer"),
  course: z
    .string()
    .trim()
    .min(2, "Select or enter a course name")
    .max(80, "Course name must be 80 characters or fewer"),
  category: z.enum(["assignment", "quiz", "lab", "project", "exam"], {
    message: "Choose a valid assessment type",
  }),
  dueAt: z.string().refine((val) => !Number.isNaN(new Date(val).getTime()), {
    message: "Enter a valid due date and time",
  }),
  instructions: z
    .string()
    .trim()
    .max(1000, "Instructions must be 1,000 characters or fewer")
    .default(""),
  portalUrl: portalUrlSchema,
  notifyImmediately: z.boolean().default(true),
});

export type DeadlineFormValues = z.infer<typeof baseDeadlineSchema>;

export function validateDeadlineInput(
  input: unknown,
  options: { nowMs?: number } = {}
):
  | { success: true; data: DeadlineFormValues }
  | { success: false; fieldErrors: Record<string, string> } {
  const parsed = baseDeadlineSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { success: false, fieldErrors };
  }

  const nowMs = options.nowMs ?? Date.now();
  const dueMs = new Date(parsed.data.dueAt).getTime();
  if (dueMs <= nowMs) {
    return {
      success: false,
      fieldErrors: {
        dueAt: "Due date and time must be in the future.",
      },
    };
  }

  return { success: true, data: parsed.data };
}
