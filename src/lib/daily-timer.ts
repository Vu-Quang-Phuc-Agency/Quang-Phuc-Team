import { randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Starts scheduled internal jobs from inside the web process, so the server needs no extra cron or stored key
 * (docs/04-architecture.md §3.10). Each job runs in a route handler, where caching and `after()` work as usual.
 */
const RUN_HOUR_VN = 8;
export const TREND_SCAN_HOURS_VN = [8, 20] as const;
const VN_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;
const START_DELAY_MS = 2 * 60_000;
const TREND_START_DELAY_MS = 2 * 60_000 + 30_000;
const KEY_HEADER = "x-daily-key";

// The timer and the route are separate bundles of one process.
const globalForTimer = globalThis as unknown as { dailyJobKey?: string };

/** Milliseconds until the next 08:00 in Vietnam (UTC+7, no daylight saving). */
export function msUntilNextRun(now: number): number {
  const todayRun = Math.floor((now + VN_OFFSET_MS) / DAY_MS) * DAY_MS + RUN_HOUR_VN * 3_600_000 - VN_OFFSET_MS;
  return now < todayRun ? todayRun - now : todayRun + DAY_MS - now;
}

/** After a restart later than 08:00 the day's job may have been missed; the route skips it when it was not. */
export function missedToday(now: number): boolean {
  return msUntilNextRun(now) > DAY_MS - (24 - RUN_HOUR_VN) * 3_600_000;
}

/** Milliseconds until the next scheduled TikTok trend scan hour in Vietnam (default 08:00 & 20:00). */
export function msUntilNextTrendScan(now: number, hours: readonly number[] = TREND_SCAN_HOURS_VN): number {
  const sorted = [...hours].sort((a, b) => a - b);
  const startOfDay = Math.floor((now + VN_OFFSET_MS) / DAY_MS) * DAY_MS - VN_OFFSET_MS;
  for (const hour of sorted) {
    const candidate = startOfDay + hour * 3_600_000;
    if (now < candidate) return candidate - now;
  }
  return startOfDay + DAY_MS + (sorted[0] ?? RUN_HOUR_VN) * 3_600_000 - now;
}

/**
 * Current Vietnam slot key (e.g. "2027-01-02-08" or "2027-01-02-20") for deduplicating scheduled
 * trend scans across restarts. Returns null before the first scheduled hour of the day.
 */
export function trendSlotKeyInVietnam(now: number, hours: readonly number[] = TREND_SCAN_HOURS_VN): string | null {
  const vnMs = now + VN_OFFSET_MS;
  const date = new Date(vnMs);
  const vnHour = date.getUTCHours();
  const sorted = [...hours].sort((a, b) => a - b);
  let activeHour: number | null = null;
  for (const hour of sorted) {
    if (vnHour >= hour) activeHour = hour;
  }
  if (activeHour === null) return null;
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}-${String(activeHour).padStart(2, "0")}`;
}

export function isDailyRequest(request: Request): boolean {
  const expected = globalForTimer.dailyJobKey;
  const given = request.headers.get(KEY_HEADER);
  if (!expected || !given || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

async function callEndpoint(key: string, path: string, label: string) {
  const url = `http://127.0.0.1:${process.env.PORT || 3000}${path}`;
  try {
    const response = await fetch(url, { method: "POST", headers: { [KEY_HEADER]: key } });
    console.log(`[${label}] ${response.status} ${await response.text()}`);
  } catch (error) {
    console.error(`[${label}] could not run:`, error instanceof Error ? error.message : "unknown error");
  }
}

export function startDailyTimer() {
  if (globalForTimer.dailyJobKey) return;
  const key = randomUUID();
  globalForTimer.dailyJobKey = key;

  const scheduleDaily = () => {
    setTimeout(() => {
      void callEndpoint(key, "/api/cron/daily", "daily");
      scheduleDaily();
    }, msUntilNextRun(Date.now())).unref();
  };
  if (missedToday(Date.now())) {
    setTimeout(() => void callEndpoint(key, "/api/cron/daily", "daily"), START_DELAY_MS).unref();
  }
  scheduleDaily();

  const scheduleTrends = () => {
    setTimeout(() => {
      void callEndpoint(key, "/api/cron/trends", "trends-cron");
      scheduleTrends();
    }, msUntilNextTrendScan(Date.now())).unref();
  };
  if (trendSlotKeyInVietnam(Date.now()) !== null) {
    setTimeout(() => void callEndpoint(key, "/api/cron/trends", "trends-cron"), TREND_START_DELAY_MS).unref();
  }
  scheduleTrends();
}
