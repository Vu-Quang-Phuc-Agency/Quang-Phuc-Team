/** Warning levels for /admin/system (docs/01-scope.md §16). Pure, shared by server and client. */
export type Level = "ok" | "warning" | "danger" | "unknown";

const DAY_MS = 86_400_000;

/** Whole calendar days from `today` to `expiresOn`, both "YYYY-MM-DD" in Vietnam time. Negative once expired. */
export function daysUntil(expiresOn: string, today: string): number {
  return Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
}

/** A copy older than two weeks means the weekly backup job has stopped. */
export function backupState(backup: { at: string; ok: boolean } | null, now: number): "yes" | "old" | "no" {
  if (!backup?.ok) return "no";
  return now - Date.parse(backup.at) > 14 * DAY_MS ? "old" : "yes";
}

export function expiryLevel(daysLeft: number | null): Level {
  if (daysLeft === null) return "unknown";
  if (daysLeft < 7) return "danger";
  return daysLeft < 30 ? "warning" : "ok";
}

export function usageLevel(used: number | null, limit: number): Level {
  if (used === null || limit <= 0) return "unknown";
  const ratio = used / limit;
  if (ratio >= 0.95) return "danger";
  return ratio >= 0.8 ? "warning" : "ok";
}
