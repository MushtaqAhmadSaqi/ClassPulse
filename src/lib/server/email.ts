import { formatDueDatePKT } from "@/lib/dates";
import type { Deadline } from "@/types";

export function buildDigestEmailHtml(
  cohortName: string,
  deadlines: Deadline[]
): string {
  const items = deadlines
    .map(
      (d) =>
        `<li><strong>${d.title}</strong> (${d.course}) — ${formatDueDatePKT(d.dueAt)}</li>`
    )
    .join("");

  return `
    <div style="font-family: Inter, sans-serif; color: #172033; max-width: 560px;">
      <h2>Upcoming deadlines for ${cohortName}</h2>
      <ul>${items || "<li>No upcoming deadlines right now.</li>"}</ul>
    </div>
  `.trim();
}
