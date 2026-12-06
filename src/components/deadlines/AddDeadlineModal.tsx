"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import type { AssessmentCategory, Deadline } from "@/types";
import { useAssignments } from "@/hooks/useAssignments";
import { ASSESSMENT_CATEGORIES, validateDeadlineInput } from "@/lib/validation/assignments";
import {
  combinePKTDateTimeToIso,
  formatCategoryLabel,
  formatDueDatePKT,
  toPKTDateInputValue,
  toPKTTimeInputValue,
} from "@/lib/dates";
import { Modal } from "@/components/ui/Modal";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

function AddDeadlineModalContent({
  onClose,
  editingDeadline,
}: {
  onClose: () => void;
  editingDeadline: Deadline | null;
}) {
  const { activeClass, courses, createDeadline, updateDeadline } = useAssignments();
  const isEdit = Boolean(editingDeadline);

  const [title, setTitle] = useState(() => editingDeadline?.title ?? "");
  const [courseOption, setCourseOption] = useState(() => {
    if (!editingDeadline) return courses[0] ?? "__CUSTOM__";
    return courses.includes(editingDeadline.course)
      ? editingDeadline.course
      : "__CUSTOM__";
  });
  const [customCourse, setCustomCourse] = useState(() => {
    if (!editingDeadline) return "";
    return courses.includes(editingDeadline.course) ? "" : editingDeadline.course;
  });
  const [category, setCategory] = useState<AssessmentCategory>(
    () => editingDeadline?.category ?? "assignment"
  );
  const [dateStr, setDateStr] = useState(() => {
    if (editingDeadline) return toPKTDateInputValue(editingDeadline.dueAt);
    const defaultDueIso = new Date(Date.now() + 3 * 24 * 60 * 60_000).toISOString();
    return toPKTDateInputValue(defaultDueIso);
  });
  const [timeStr, setTimeStr] = useState(() =>
    editingDeadline ? toPKTTimeInputValue(editingDeadline.dueAt) : "23:59"
  );
  const [instructions, setInstructions] = useState(
    () => editingDeadline?.instructions ?? ""
  );
  const [portalUrl, setPortalUrl] = useState(
    () => editingDeadline?.portalUrl ?? ""
  );
  const [notifyImmediately, setNotifyImmediately] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publishedDeadline, setPublishedDeadline] = useState<Deadline | null>(null);

  const resolvedCourse =
    courseOption === "__CUSTOM__" ? customCourse.trim() : courseOption;

  const combinedIso = useMemo(
    () => combinePKTDateTimeToIso(dateStr, timeStr),
    [dateStr, timeStr]
  );

  const dueDateChangedOnEdit = useMemo(() => {
    if (!editingDeadline || !combinedIso) return false;
    return (
      new Date(editingDeadline.dueAt).getTime() !==
      new Date(combinedIso).getTime()
    );
  }, [editingDeadline, combinedIso]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!combinedIso) {
      setErrors({ dueAt: "Select a valid date and time." });
      return;
    }

    const result = validateDeadlineInput({
      title,
      course: resolvedCourse,
      category,
      dueAt: combinedIso,
      instructions,
      portalUrl,
      notifyImmediately,
    });

    if (!result.success) {
      setErrors(result.fieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingDeadline) {
        const updated = updateDeadline(editingDeadline.id, {
          title: result.data.title,
          course: result.data.course,
          category: result.data.category,
          dueAt: result.data.dueAt,
          instructions: result.data.instructions,
          portalUrl: result.data.portalUrl || undefined,
          notifyImmediately: true,
        });
        if (updated) onClose();
      } else {
        const created = createDeadline({
          title: result.data.title,
          course: result.data.course,
          category: result.data.category,
          dueAt: result.data.dueAt,
          instructions: result.data.instructions,
          portalUrl: result.data.portalUrl || undefined,
          notifyImmediately: result.data.notifyImmediately,
        });
        setPublishedDeadline(created);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (publishedDeadline) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Deadline published"
        subtitle={`${activeClass.name} · ${activeClass.semester}`}
        maxWidthClass="max-w-lg"
      >
        <div className="px-5 py-10 flex flex-col items-center text-center gap-4">
          <div className="w-14 h-14 rounded-full bg-status-done-bg border border-status-done-border flex items-center justify-center text-status-done-text">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <h3 className="text-headline-md text-on-surface">Deadline published</h3>
            <p className="text-body-md text-on-surface-muted">
              {publishedDeadline.title} is now live for {activeClass.name}
              {publishedDeadline.notifyOnCreate
                ? " and notifications were queued."
                : "."}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 w-full max-w-xs pt-2">
            <Button onClick={onClose}>Back to deadlines</Button>
            <Link
              href={`/dashboard/deadlines/${publishedDeadline.id}`}
              onClick={onClose}
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-sm border border-outline-control bg-surface text-on-surface hover:bg-surface-container text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Open published deadline
            </Link>
          </div>
        </div>
      </Modal>
    );
  }

  const dueAtDescribedBy = errors.dueAt
    ? "dl-due-at-error"
    : combinedIso
    ? "dl-due-at-preview"
    : undefined;

  const formFooter = (
    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
      <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
        Cancel
      </Button>
      <Button
        type="submit"
        form="add-deadline-form"
        loading={isSubmitting}
      >
        {isEdit ? "Save changes" : "Publish deadline"}
      </Button>
    </div>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? "Edit deadline" : "Add deadline"}
      subtitle={`${activeClass.name} · ${activeClass.semester}`}
      maxWidthClass="max-w-lg"
      footer={formFooter}
    >
      <form
        id="add-deadline-form"
        onSubmit={handleSubmit}
        className="p-5 flex flex-col gap-4"
      >
      {isEdit && dueDateChangedOnEdit && (
        <div
          role="status"
          className="p-3 rounded-md bg-urgency-upcoming-bg border border-urgency-upcoming-border flex items-start gap-2.5"
        >
          <Info
            className="w-[18px] h-[18px] text-urgency-upcoming-text shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-body-sm text-urgency-upcoming-text">
            Changing the due date will notify {activeClass.name} and reset
            upcoming reminder tiers.
          </p>
        </div>
      )}

      <Input
        label="Title"
        placeholder="e.g., Quiz 3: Dynamic Programming"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setErrors((prev) => ({ ...prev, title: "" }));
        }}
        error={errors.title}
        required
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="dl-course" className="text-label-md text-on-surface">
            Course
          </label>
          <select
            id="dl-course"
            value={courseOption}
            onChange={(e) => {
              setCourseOption(e.target.value);
              setErrors((prev) => ({ ...prev, course: "" }));
            }}
            className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            {courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__CUSTOM__">Custom course...</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="dl-category" className="text-label-md text-on-surface">
            Type
          </label>
          <select
            id="dl-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as AssessmentCategory)}
            className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            {ASSESSMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {formatCategoryLabel(cat)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {courseOption === "__CUSTOM__" && (
        <Input
          label="Custom course code & name"
          placeholder="e.g., CS-312 Computer Networks"
          value={customCourse}
          onChange={(e) => {
            setCustomCourse(e.target.value);
            setErrors((prev) => ({ ...prev, course: "" }));
          }}
          error={errors.course}
          required
        />
      )}
      {courseOption !== "__CUSTOM__" && errors.course && (
        <span role="alert" className="text-body-sm text-status-cancelled-text">
          {errors.course}
        </span>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-2.5">
          <Input
            label="Due date"
            type="date"
            value={dateStr}
            onChange={(e) => {
              setDateStr(e.target.value);
              setErrors((prev) => ({ ...prev, dueAt: "" }));
            }}
            invalid={Boolean(errors.dueAt)}
            aria-describedby={dueAtDescribedBy}
            required
          />
          <Input
            label="Due time (PKT)"
            type="time"
            value={timeStr}
            onChange={(e) => {
              setTimeStr(e.target.value);
              setErrors((prev) => ({ ...prev, dueAt: "" }));
            }}
            invalid={Boolean(errors.dueAt)}
            aria-describedby={dueAtDescribedBy}
            required
          />
        </div>
        {errors.dueAt ? (
          <span
            id="dl-due-at-error"
            role="alert"
            className="text-body-sm text-status-cancelled-text"
          >
            {errors.dueAt}
          </span>
        ) : (
          combinedIso && (
            <span
              id="dl-due-at-preview"
              className="text-body-sm text-on-surface-muted tabular-nums"
            >
              Preview: {formatDueDatePKT(combinedIso)}
            </span>
          )
        )}
      </div>

      <Textarea
        label="Instructions"
        rows={3}
        maxLength={1000}
        charCount={instructions.length}
        maxChars={1000}
        placeholder="Syllabus coverage, submission rules, or **bold** / bullet notes..."
        value={instructions}
        onChange={(e) => {
          setInstructions(e.target.value);
          setErrors((prev) => ({ ...prev, instructions: "" }));
        }}
        hint="Supports **bold**, `code`, bullet lists, and HTTPS links."
        error={errors.instructions}
      />

      <Input
        label="Course portal link (optional)"
        type="url"
        placeholder="https://lms.nu.edu.pk/..."
        value={portalUrl}
        onChange={(e) => {
          setPortalUrl(e.target.value);
          setErrors((prev) => ({ ...prev, portalUrl: "" }));
        }}
        error={errors.portalUrl}
      />

      {!isEdit && (
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface-container border border-outline cursor-pointer min-h-[56px]">
          <div className="flex flex-col">
            <span className="text-label-lg text-on-surface">
              Notify class now
            </span>
            <span className="text-body-sm text-on-surface-muted">
              Send a push alert to {activeClass.name}
            </span>
          </div>
          <input
            type="checkbox"
            checked={notifyImmediately}
            onChange={(e) => setNotifyImmediately(e.target.checked)}
            className="w-5 h-5 rounded accent-primary border border-outline-control"
          />
        </label>
      )}
      </form>
    </Modal>
  );
}

export function AddDeadlineModal({
  open,
  onClose,
  editingDeadline = null,
}: {
  open: boolean;
  onClose: () => void;
  editingDeadline?: Deadline | null;
}) {
  if (!open) return null;

  return (
    <AddDeadlineModalContent
      key={`${editingDeadline?.id ?? "new"}-open`}
      onClose={onClose}
      editingDeadline={editingDeadline}
    />
  );
}
