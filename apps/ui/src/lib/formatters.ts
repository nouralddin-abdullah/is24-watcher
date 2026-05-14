/** Small time / interval formatting helpers. */

/** Render a duration in ms as a human-friendly relative string. */
export function relativeTime(ms: number): string {
  if (ms <= 0) return "due now";
  const totalSec = Math.floor(ms / 1000);
  if (totalSec < 60) return `in ${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  if (totalMin < 60) return `in ${totalMin}m`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `in ${hrs}h ${mins}m` : `in ${hrs}h`;
}

/** Render interval in minutes as a human-friendly string. */
export function humanInterval(minutes: number): string {
  if (minutes < 60) return `${minutes}min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

/** Start of today UTC midnight as a Date. */
export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Format an ISO timestamp for the history table Time column.
 * - Today's rows: "HH:mm:ss"
 * - Yesterday's rows: "Yesterday HH:mm"
 * - Older: "MMM D HH:mm" (e.g. "May 7 14:23")
 */
export function formatHistoryTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
  const yesterdayStart = new Date(todayStart); yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");

  if (d >= todayStart) return `${hh}:${mm}:${ss}`;
  if (d >= yesterdayStart) return `Yesterday ${hh}:${mm}`;
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${hh}:${mm}`;
}
