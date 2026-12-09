import Link from "next/link";
import { BookOpen } from "lucide-react";

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="cp-brand" aria-label="ClassPulse home">
      <span className="cp-brand-mark"><BookOpen size={21} strokeWidth={2.2} aria-hidden="true" /></span>
      {!compact && <span>ClassPulse</span>}
    </Link>
  );
}
