"use client";

import React, { useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { createClassSchema } from "@/lib/validation/classes";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export function ClassForm({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { createClass } = useClassPulse();
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const parsed = createClassSchema.safeParse({ name, department, semester });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      window.requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await createClass(parsed.data);
      setName("");
      setDepartment("");
      setSemester("");
      setErrors({});
      onClose();
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "Could not create class." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create new class"
      subtitle="Set up a cohort and generate a shareable invite code."
      maxWidthClass="max-w-md"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-class-form"
            loading={isSubmitting}
          >
            Create class
          </Button>
        </div>
      }
    >
      <form
        id="create-class-form"
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="p-5 flex flex-col gap-4"
      >
        {errors.form && (
          <div
            role="alert"
            className="rounded-md border border-status-cancelled-border bg-status-cancelled-bg p-3 text-body-sm text-status-cancelled-text flex items-start gap-2"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errors.form}</span>
          </div>
        )}
        <Input
          label="Class name"
          placeholder="e.g., BSCS-6A"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((p) => ({ ...p, name: "" }));
          }}
          error={errors.name}
          required
        />
        <Input
          label="Department"
          placeholder="e.g., Computer Science"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setErrors((p) => ({ ...p, department: "" }));
          }}
          error={errors.department}
          required
        />
        <Input
          label="Semester"
          placeholder="e.g., Fall 2027"
          value={semester}
          onChange={(e) => {
            setSemester(e.target.value);
            setErrors((p) => ({ ...p, semester: "" }));
          }}
          error={errors.semester}
          required
        />
      </form>
    </Modal>
  );
}
