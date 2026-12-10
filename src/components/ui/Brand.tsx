import { Space_Grotesk } from "next/font/google";
import Link from "next/link";

const wordmark = Space_Grotesk({
  subsets: ["latin"],
  weight: "600",
  display: "swap",
  variable: "--font-brand",
});

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="cp-brand" aria-label="ClassPulse home">
      <span className="cp-brand-mark" aria-hidden="true" />
      {!compact && (
        <span className={`cp-brand-wordmark ${wordmark.variable}`}>
          Class<span>Pulse</span>
        </span>
      )}
    </Link>
  );
}
