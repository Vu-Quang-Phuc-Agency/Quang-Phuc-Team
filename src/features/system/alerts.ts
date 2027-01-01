import type { Level } from "./levels";

/** Decides what the daily check reports (docs/01-scope.md §16). Pure: no database, no clock. */
export type Alert = { key: string; text: string };

type Service = { id: string | null; name: string; expiresAt: string | null; daysLeft: number | null; level: Level };
type Usage = { label: string; used: number | null; limit: number; level: Level };

const MILESTONES = [1, 7, 30] as const;

/** The nearest reminder already reached, e.g. 20 days left belongs to the 30-day reminder. */
function milestoneOf(daysLeft: number): string | null {
  if (daysLeft < 0) return "expired";
  const reached = MILESTONES.find((milestone) => daysLeft <= milestone);
  return reached === undefined ? null : String(reached);
}

function expiryText(name: string, daysLeft: number): string {
  if (daysLeft < 0) return `${name} đã hết hạn ${-daysLeft} ngày.`;
  return daysLeft === 0 ? `${name} hết hạn hôm nay.` : `${name} còn ${daysLeft} ngày là hết hạn.`;
}

/**
 * Everything worth a reminder on `today` ("YYYY-MM-DD"). Each `key` stays the same until the situation
 * changes, so the caller sends a reminder once by remembering keys.
 */
export function collectAlerts(
  input: { services: Service[]; capacity: Usage[]; backup: "yes" | "old" | "no" },
  today: string,
): Alert[] {
  const month = today.slice(0, 7);
  const alerts: Alert[] = [];

  for (const service of input.services) {
    const milestone = service.expiresAt && service.daysLeft !== null ? milestoneOf(service.daysLeft) : null;
    if (milestone !== null && service.daysLeft !== null) {
      alerts.push({
        key: `expiry:${service.id ?? service.name}:${service.expiresAt}:${milestone}`,
        text: expiryText(service.name, service.daysLeft),
      });
    } else if (service.level === "danger") {
      // Not about a date: the registry has put the domain on hold.
      alerts.push({ key: `blocked:${service.name}:${month}`, text: `${service.name} đang bị khóa.` });
    }
  }

  for (const item of input.capacity) {
    if (item.used === null || (item.level !== "warning" && item.level !== "danger")) continue;
    alerts.push({
      key: `usage:${item.label}:${item.level}:${month}`,
      text: `${item.label} đã dùng ${Math.round((item.used / item.limit) * 100)}%.`,
    });
  }

  if (input.backup === "old") {
    alerts.push({ key: `backup:${month}`, text: "Bản sao lưu đã quá 14 ngày. Hãy mở máy tính có lịch sao lưu." });
  }
  return alerts;
}
