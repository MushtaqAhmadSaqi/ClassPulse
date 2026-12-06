"use client";

import React, { useState } from "react";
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createClassSchema.safeParse({ name, department, semester });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    createClass(parsed.data);
    setName("");
    setDepartment("");
    setSemester("");
    setErrors({});
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create new class"
      subtitle="Set up a cohort and generate a shareable invite code."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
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

        <div className="pt-1 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Create class</Button>
        </div>
      </form>
    </Modal>
  );
}
