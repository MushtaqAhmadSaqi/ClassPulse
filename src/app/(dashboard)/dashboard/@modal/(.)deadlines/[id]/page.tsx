"use client";

import React, { use } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { DeadlineDetail } from "@/components/deadlines/DeadlineDetail";

export default function InterceptedDeadlineModalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const handleClose = () => {
    router.back();
  };

  return (
    <Modal
      open
      onClose={handleClose}
      variant="responsive"
      maxWidthClass="md:max-w-[560px] lg:max-w-[720px]"
      title="Deadline details"
    >
      <DeadlineDetail
        deadlineId={id}
        isModal
        onCloseModal={handleClose}
      />
    </Modal>
  );
}
