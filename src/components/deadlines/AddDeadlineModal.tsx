"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock3,
  ExternalLink,
  Eye,
  Info,
  Pencil,
} from "lucide-react";
import type { AssessmentCategory, Deadline } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
import { useAssignments } from "@/hooks/useAssignments";
import { ASSESSMENT_CATEGORIES, validateDeadlineInput } from "@/lib/validation/assignments";
import {
  combinePKTDateTimeToIso,
  formatCategoryLabel,
  formatCountdown,
  formatDueDatePKT,
  toPKTDateInputValue,
  toPKTTimeInputValue,
} from "@/lib/dates";
import { Modal } from "@/components/ui/Modal";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { CategoryBadge, RoleBadge } from "@/components/ui/Badge";
import { SafeMarkdown } from "@/components/ui/SafeMarkdown";
import { CountdownBadge } from "@/components/deadlines/CountdownBadge";

const DAY_MS = 24 * 60 * 60_000;

function shiftPKTDate(baseMs: number, days: number): string {
  return toPKTDateInputValue(new Date(baseMs + days * DAY_MS).toISOString());
}

function AddDeadlineModalContent({
  onClose,
  editingDeadline,
  defaultCourse,
  initialMode = "full",
}: {
  onClose: () => void;
  editingDeadline: Deadline | null;
  defaultCourse?: string;
  initialMode?: "full" | "reschedule";
}) {
  const { classes, currentUser, currentRole } = useClassPulse();
  const { activeClass, courses, nowMs, createDeadline, updateDeadline } = useAssignments();
  const targetClass = editingDeadline
    ? (classes.find((c) => c.id === editingDeadline.classId) ?? activeClass)
    : activeClass;
  const isEdit = Boolean(editingDeadline);
  const [mode, setMode] = useState<"full" | "reschedule">(() =>
    editingDeadline ? initialMode : "full"
  );
  const [activeTab, setActiveTab] = useState<"write" | "preview">("write");
  const isRescheduleOnly = isEdit && mode === "reschedule";

  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const successButtonRef = useRef<HTMLButtonElement>(null);

  const [title, setTitle] = useState(() => editingDeadline?.title ?? "");
  const [courseOption, setCourseOption] = useState(() => {
    if (!editingDeadline) {
      if (defaultCourse && courses.includes(defaultCourse)) return defaultCourse;
      return courses[0] ?? "__CUSTOM__";
    }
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
    return shiftPKTDate(Date.now(), 3);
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
  const [showOptionalFields, setShowOptionalFields] = useState(() =>
    Boolean(editingDeadline?.instructions?.trim() || editingDeadline?.portalUrl?.trim())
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

  const rescheduleBaseMs = useMemo(() => {
    if (!editingDeadline) return nowMs;
    return Math.max(nowMs, new Date(editingDeadline.dueAt).getTime());
  }, [editingDeadline, nowMs]);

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
      if (activeTab === "preview") setActiveTab("write");
      if (result.fieldErrors.instructions || result.fieldErrors.portalUrl) {
        setShowOptionalFields(true);
      }
      if (
        isRescheduleOnly &&
        Object.keys(result.fieldErrors).some((key) => key !== "dueAt")
      ) {
        setMode("full");
      }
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

  const modalTitle = isRescheduleOnly
    ? "Reschedule deadline"
    : isEdit
    ? "Edit deadline"
    : "Add deadline";

  const submitLabel = isSubmitting
    ? isRescheduleOnly
      ? "Saving…"
      : isEdit
      ? "Saving…"
      : "Publishing…"
    : isRescheduleOnly
    ? "Save new due time"
    : isEdit
    ? "Save changes"
    : "Publish deadline";

  const formFooter = (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2 sm:flex sm:justify-end">
      {!isRescheduleOnly && activeTab === "preview" ? (
        <Button
          variant="secondary"
          onClick={() => setActiveTab("write")}
          disabled={isSubmitting}
        >
          Back to edit
        </Button>
      ) : (
        <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
      )}
      <Button type="submit" form={formId} loading={isSubmitting}>
        {submitLabel}
      </Button>
    </div>
  );

  const datePresets = isRescheduleOnly
    ? [
        { label: "+1 day", value: shiftPKTDate(rescheduleBaseMs, 1) },
        { label: "+2 days", value: shiftPKTDate(rescheduleBaseMs, 2) },
        { label: "+1 week", value: shiftPKTDate(rescheduleBaseMs, 7) },
      ]
    : [
        { label: "Tomorrow", value: shiftPKTDate(nowMs, 1) },
        { label: "+3 days", value: shiftPKTDate(nowMs, 3) },
        { label: "+7 days", value: shiftPKTDate(nowMs, 7) },
      ];

  const timePresets = [
    { label: "5:00 PM", value: "17:00" },
    { label: "11:59 PM", value: "23:59" },
  ];

  const deadlineFieldset = (
    <fieldset className="flex min-w-0 flex-col gap-3 rounded-md border border-outline bg-surface-subtle p-3.5">
      <legend className="px-1 text-label-md">Deadline</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-label-sm text-on-surface-muted mr-1">Quick set:</span>
        {datePresets.map((preset) => {
          const active = dateStr === preset.value;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setDateStr(preset.value);
                setErrors((prev) => ({ ...prev, dueAt: "" }));
              }}
              className={`min-h-[44px] px-3 rounded-sm border text-label-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                active
                  ? "cp-selected"
                  : "border-outline-control bg-surface text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        {timePresets.map((preset) => {
          const active = timeStr === preset.value;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setTimeStr(preset.value);
                setErrors((prev) => ({ ...prev, dueAt: "" }));
              }}
              className={`min-h-[44px] px-3 rounded-sm border text-label-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                active
                  ? "cp-selected"
                  : "border-outline-control bg-surface text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          className="inline-flex items-start gap-1.5 text-body-sm text-status-cancelled-text"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errors.dueAt}</span>
        </span>
      ) : (
        combinedIso && (
          <span
            id={`${formId}-due-at-preview`}
            className="text-body-sm text-on-surface-muted tabular-nums"
          >
            {formatDueDatePKT(combinedIso)}
            {new Date(combinedIso).getTime() > nowMs
              ? ` · ${formatCountdown(combinedIso, nowMs)}`
              : ""}
          </span>
        )
      )}
    </fieldset>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={modalTitle}
      subtitle={`${targetClass.name} · ${targetClass.semester}`}
      maxWidthClass={isRescheduleOnly ? "max-w-[520px]" : "max-w-[640px]"}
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
          <div
            role="alert"
            className="rounded-md border-2 border-status-cancelled-text bg-status-cancelled-bg p-3 text-body-sm text-status-cancelled-text flex items-start gap-2"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {!isRescheduleOnly && (
          <div
            role="tablist"
            aria-label="Deadline composer view"
            className="grid grid-cols-2 gap-1 rounded-md bg-surface-container p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "write"}
              onClick={() => setActiveTab("write")}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-sm border text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                activeTab === "write"
                  ? "cp-selected shadow-[var(--cp-shadow-sm)]"
                  : "border-transparent text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <Pencil className="size-4" aria-hidden="true" />
              <span>Write details</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "preview"}
              onClick={() => setActiveTab("preview")}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-sm border text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                activeTab === "preview"
                  ? "cp-selected shadow-[var(--cp-shadow-sm)]"
                  : "border-transparent text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <Eye className="size-4" aria-hidden="true" />
              <span>Preview as student</span>
            </button>
          </div>
        )}

        {isEdit && dueDateChangedOnEdit && (
          <div
            role="status"
            className="p-3 rounded-md bg-warning-banner-bg border-2 border-warning-border flex items-start gap-2.5 text-warning-banner-text"
          >
            <Info className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-body-sm">
              Changing the due date will notify {targetClass.name} and reset
              upcoming reminder tiers.
            </p>
          </div>
        )}

        {isRescheduleOnly ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-md border border-outline bg-surface-subtle p-3.5 flex flex-col gap-1">
              <p className="text-label-lg text-on-surface [overflow-wrap:anywhere]">
                {title}
              </p>
              <p className="text-body-sm text-on-surface-muted">
                {resolvedCourse} · Currently due{" "}
                {editingDeadline ? formatDueDatePKT(editingDeadline.dueAt) : ""}
              </p>
            </div>
            {deadlineFieldset}
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => setMode("full")}
            >
              Edit all details instead
            </Button>
          </div>
        ) : (
          <>
            <div className={activeTab === "preview" ? "hidden" : "flex flex-col gap-4"}>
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
                <Select
                  id="dl-course"
                  label="Course"
                  value={courseOption}
                  aria-invalid={courseOption !== "__CUSTOM__" && Boolean(errors.course)}
                  aria-describedby={courseOption !== "__CUSTOM__" && errors.course ? `${formId}-course-error` : undefined}
                  onChange={(e) => {
                    setCourseOption(e.target.value);
                    setErrors((prev) => ({ ...prev, course: "" }));
                  }}
                >
                  {courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Custom course...</option>
                </Select>

                <Select
                  id="dl-category"
                  label="Type"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AssessmentCategory)}
                >
                  {ASSESSMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategoryLabel(cat)}
                    </option>
                  ))}
                </Select>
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

              {deadlineFieldset}

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  aria-expanded={showOptionalFields}
                  aria-controls={`${formId}-optional-fields`}
                  onClick={() => setShowOptionalFields((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-sm px-2 -ml-2 text-label-md text-primary hover:bg-primary-container/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <ChevronDown
                    className={`size-4 transition-transform duration-[var(--cp-duration-state)] ${showOptionalFields ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                  <span>
                    {showOptionalFields
                      ? "Hide instructions and portal link"
                      : "Add instructions or portal link (optional)"}
                  </span>
                </button>

                <div
                  id={`${formId}-optional-fields`}
                  hidden={!showOptionalFields}
                  className={showOptionalFields ? "flex flex-col gap-3" : "hidden"}
                >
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
                </div>
              </div>

              {!isEdit && (
                <label
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-lg border cursor-pointer min-h-[56px] transition-colors ${
                    notifyImmediately
                      ? "border-primary/40 bg-primary-container/40"
                      : "border-outline bg-surface-subtle"
                  }`}
                >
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
                    className="w-5 h-5 rounded accent-primary border border-outline-control shrink-0"
                  />
                </label>
              )}
            </div>

            {activeTab === "preview" && (
              <div className="flex flex-col gap-3">
                <p className="text-label-md text-on-surface-muted">
                  Student feed &amp; detail preview
                </p>
                <article className="cp-panel p-4 sm:p-5 flex flex-col gap-3 border-l-[3px] border-l-primary">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={category} />
                    {combinedIso && (
                      <CountdownBadge
                        dueAt={combinedIso}
                        nowMs={nowMs}
                        lifecycle="active"
                      />
                    )}
                  </div>
                  <div>
                    <h3 className="text-spotlight-title text-on-surface [overflow-wrap:anywhere]">
                      {title.trim() || "Untitled deadline"}
                    </h3>
                    <p className="mt-0.5 text-body-md text-on-surface-muted [overflow-wrap:anywhere]">
                      {resolvedCourse || "No course selected"}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-body-md font-medium text-on-surface tabular-nums">
                    <Clock3 className="size-4 text-primary shrink-0" aria-hidden="true" />
                    <span>
                      {combinedIso ? formatDueDatePKT(combinedIso) : "Choose a valid date and time"}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-outline flex flex-col gap-1.5 [overflow-wrap:anywhere]">
                    <span className="text-label-md text-on-surface">Instructions</span>
                    <SafeMarkdown content={instructions} />
                  </div>
                  {portalUrl.trim() && (
                    <span className="inline-flex items-center gap-1 text-label-sm text-primary">
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      {portalUrl.trim()}
                    </span>
                  )}
                  <div className="pt-2 border-t border-outline flex flex-wrap items-center gap-2 text-body-sm text-on-surface-muted">
                    <span>Posted by {currentUser.name}</span>
                    <RoleBadge role={currentRole} />
                  </div>
                </article>
                {!isEdit && (
                  <p className="inline-flex items-center gap-2 text-body-sm text-on-surface-muted">
                    <BellRing className="size-4 text-primary shrink-0" aria-hidden="true" />
                    <span>
                      {notifyImmediately
                        ? `Push alert will be queued for ${targetClass.name}.`
                        : "Silent publish — no immediate push alert."}
                    </span>
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </form>
    </Modal>
  );
}

export function AddDeadlineModal({
  open,
  onClose,
  editingDeadline = null,
  defaultCourse,
  initialMode = "full",
}: {
  open: boolean;
  onClose: () => void;
  editingDeadline?: Deadline | null;
  defaultCourse?: string;
  initialMode?: "full" | "reschedule";
}) {
  if (!open) return null;

  return (
    <AddDeadlineModalContent
      key={`${editingDeadline?.id ?? "new"}-${initialMode}-open`}
      onClose={onClose}
      editingDeadline={editingDeadline}
      defaultCourse={defaultCourse}
      initialMode={initialMode}
    />
  );
}
