"use client";

import React, { use } from "react";
import { useRouter } from "next/navigation";
import { useClassPulse } from "@/context/ClassPulseContext";
import { Modal } from "@/components/ui/Modal";
import { DeadlineDetail } from "@/components/deadlines/DeadlineDetail";

export default function InterceptedDeadlineModalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { activeClass } = useClassPulse();

  const handleClose = () => {
    router.back();
  };

  return (
    <Modal
      open
      onClose={handleClose}
      variant="responsive"
      maxWidthClass="max-w-xl"
      title="Deadline details"
      subtitle={activeClass.name}
    >
      <DeadlineDetail
        deadlineId={id}
        isModal
        onCloseModal={handleClose}
      />
    </Modal>
  );
}
