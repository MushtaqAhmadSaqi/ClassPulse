"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import type { AssessmentCategory, Deadline } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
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
  const { classes } = useClassPulse();
  const { activeClass, courses, createDeadline, updateDeadline } = useAssignments();
  const targetClass = editingDeadline
    ? (classes.find((c) => c.id === editingDeadline.classId) ?? activeClass)
    : activeClass;
  const isEdit = Boolean(editingDeadline);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const successButtonRef = useRef<HTMLButtonElement>(null);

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
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publishedDeadline, setPublishedDeadline] = useState<Deadline | null>(null);

  useEffect(() => {
    if (publishedDeadline) successButtonRef.current?.focus();
  }, [publishedDeadline]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    const result = validateDeadlineInput({
      title,
      course: resolvedCourse,
      category,
      dueAt: combinedIso ?? "",
      instructions,
      portalUrl,
      notifyImmediately,
    });

    if (!result.success) {
      setErrors(result.fieldErrors);
      window.requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingDeadline) {
        const updated = await updateDeadline(editingDeadline.id, {
          title: result.data.title,
          course: result.data.course,
          category: result.data.category,
          dueAt: result.data.dueAt,
          instructions: result.data.instructions,
          portalUrl: result.data.portalUrl || undefined,
          notifyImmediately: true,
        });
        if (updated) onClose();
        else setSubmitError("This deadline could not be saved. Check that it is still available.");
      } else {
        const created = await createDeadline({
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
    } catch (error) {
      setSubmitError(
        error instanceof Error && error.message
          ? error.message
          : isEdit
          ? "Could not save changes. Try again."
          : "Could not publish this deadline. Try again."
      );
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
        maxWidthClass="max-w-[640px]"
      >
        <div className="px-5 py-10 flex flex-col items-center text-center gap-4">
          <div className="grid size-14 place-items-center rounded-lg border border-status-done-border bg-status-done-bg text-status-done-text">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <p role="status" className="text-body-md text-on-surface-muted [overflow-wrap:anywhere]">
              {publishedDeadline.title} is now live for {activeClass.name}
              {publishedDeadline.notifyOnCreate
                ? " and notifications were queued."
                : "."}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 w-full max-w-xs pt-2">
            <Button ref={successButtonRef} onClick={onClose}>Back to deadlines</Button>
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
    ? `${formId}-due-at-error`
    : combinedIso
    ? `${formId}-due-at-preview`
    : undefined;

  const formFooter = (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2 sm:flex sm:justify-end">
      <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
        Cancel
      </Button>
      <Button
        type="submit"
        form={formId}
        loading={isSubmitting}
      >
        {isSubmitting
          ? (isEdit ? "Saving…" : "Publishing…")
          : (isEdit ? "Save changes" : "Publish deadline")}
      </Button>
    </div>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? "Edit deadline" : "Add deadline"}
      subtitle={`${targetClass.name} · ${targetClass.semester}`}
      maxWidthClass="max-w-[640px]"
      footer={formFooter}
    >
      <form
        id={formId}
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="p-5 flex flex-col gap-4"
      >
        {submitError && (
          <p role="alert" className="rounded-md border-2 border-status-cancelled-text bg-status-cancelled-bg p-3 text-body-sm text-status-cancelled-text">
            {submitError}
          </p>
        )}
        {isEdit && dueDateChangedOnEdit && (
          <div
            role="status"
            className="p-3 rounded-md bg-warning-banner-bg border-2 border-warning-border flex items-start gap-2.5 text-warning-banner-text"
          >
            <Info
              className="w-[18px] h-[18px] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-body-sm">
              Changing the due date will notify {targetClass.name} and reset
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
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="dl-course" className="text-label-md text-on-surface">
              Course
            </label>
            <select
              id="dl-course"
              value={courseOption}
              aria-invalid={courseOption !== "__CUSTOM__" && Boolean(errors.course)}
              aria-describedby={courseOption !== "__CUSTOM__" && errors.course ? `${formId}-course-error` : undefined}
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
          <span id={`${formId}-course-error`} role="alert" className="text-body-sm text-status-cancelled-text">
            {errors.course}
          </span>
        )}

        <fieldset className="flex min-w-0 flex-col gap-1.5 rounded-md border border-outline bg-surface-canvas p-3">
          <legend className="px-1 text-label-md">Deadline</legend>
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
              id={`${formId}-due-at-error`}
              role="alert"
              className="text-body-sm text-status-cancelled-text"
            >
              {errors.dueAt}
            </span>
          ) : (
            combinedIso && (
              <span
                id={`${formId}-due-at-preview`}
                className="text-body-sm text-on-surface-muted tabular-nums"
              >
                {formatDueDatePKT(combinedIso)}
              </span>
            )
          )}
        </fieldset>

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
