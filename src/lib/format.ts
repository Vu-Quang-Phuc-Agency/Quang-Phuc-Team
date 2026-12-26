/** Display formats — docs/02-design-system.md §8. Always store UTC, display GMT+7. */
import { differenceInCalendarDays, formatDistanceToNowStrict } from "date-fns";
import { vi } from "date-fns/locale";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { startOfDay } from "date-fns";

export const APP_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** 21/11/2026 */
export const formatDate = (date: Date | string) => formatInTimeZone(date, APP_TIME_ZONE, "dd/MM/yyyy");

/** 14:30 */
export const formatTime = (date: Date | string) => formatInTimeZone(date, APP_TIME_ZONE, "HH:mm");

/** 21/11/2026 14:30 */
export const formatDateTime = (date: Date | string) => formatInTimeZone(date, APP_TIME_ZONE, "dd/MM/yyyy HH:mm");

/** 2026-11-21 — value for <input type="date"> in Vietnam time. */
export const toDateInputValue = (date: Date | string) => formatInTimeZone(date, APP_TIME_ZONE, "yyyy-MM-dd");

/** "Vừa xong", "5 phút trước", "Hôm qua", or a date for anything older than a week. */
export function formatRelative(date: Date | string, now: Date = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const seconds = (now.getTime() - d.getTime()) / 1000;
  if (seconds < 60) return "Vừa xong";
  const days = differenceInCalendarDays(now, d);
  if (days === 1) return "Hôm qua";
  if (days > 7) return formatDate(d);
  return `${formatDistanceToNowStrict(d, { locale: vi })} trước`;
}

const thousands = new Intl.NumberFormat("vi-VN");

/** 12.500 */
export const formatNumber = (n: number) => thousands.format(n);

/** 1,2K · 3,4M · 1,1B */
export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  const units: [number, string][] = [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (const [size, suffix] of units) {
    if (abs >= size) {
      const value = Math.floor((n / size) * 10) / 10;
      return `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}${suffix}`;
    }
  }
  return thousands.format(n);
}

/** 0 B · 512 KB · 1,2 MB — binary units, Vietnamese decimal comma. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ${units[unit]}`;
}

/** Start of "today" in Vietnam time, as a UTC instant. Used for "hôm nay" filters. */
export function startOfTodayInVietnam(now: Date = new Date()): Date {
  return fromZonedTime(startOfDay(toZonedTime(now, APP_TIME_ZONE)), APP_TIME_ZONE);
}

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

/** Calendar day in Vietnam time, e.g. "2026-12-22". Used to group lists by day. */
export const dayKeyInVietnam = (date: Date | string) => formatInTimeZone(date, APP_TIME_ZONE, "yyyy-MM-dd");

function keyToNoonUtc(key: string) {
  return new Date(`${key}T12:00:00Z`);
}

/** Group heading for a day key: "Hôm nay", "Hôm qua", "Thứ Hai, 22/12" (other years add "/2025"). */
export function formatDayHeading(key: string, now: Date = new Date()): string {
  const today = dayKeyInVietnam(now);
  if (key === today) return "Hôm nay";
  const day = keyToNoonUtc(key);
  const days = differenceInCalendarDays(keyToNoonUtc(today), day);
  if (days === 1) return "Hôm qua";
  const [year, month, date] = key.split("-");
  const sameYear = year === today.slice(0, 4);
  return `${WEEKDAYS[day.getUTCDay()]}, ${date}/${month}${sameYear ? "" : `/${year}`}`;
}

/** Short timeline label for a day key: "Hôm nay", "Hôm qua", "22/12" (other years "22/12/25"). */
export function formatDayShort(key: string, now: Date = new Date()): string {
  const heading = formatDayHeading(key, now);
  if (heading === "Hôm nay" || heading === "Hôm qua") return heading;
  const [year, month, date] = key.split("-");
  return year === dayKeyInVietnam(now).slice(0, 4) ? `${date}/${month}` : `${date}/${month}/${year?.slice(2)}`;
}

/** Short month label for a day key: "Th12" (other years "Th12/25"). */
export function formatMonthShort(key: string, now: Date = new Date()): string {
  const [year, month] = key.split("-");
  const label = `Th${Number(month)}`;
  return year === dayKeyInVietnam(now).slice(0, 4) ? label : `${label}/${year?.slice(2)}`;
}
