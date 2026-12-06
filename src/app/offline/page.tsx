import type { Metadata } from "next";
import { OfflineDeadlineFeed } from "@/components/pwa/OfflineDeadlineFeed";

export const metadata: Metadata = {
  title: "Offline Deadlines",
};

export default function OfflinePage() {
  return <OfflineDeadlineFeed />;
}
