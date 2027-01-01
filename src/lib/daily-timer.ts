import { randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Starts the daily job from inside the web process, so the server needs no extra scheduled task or stored key
 * (docs/04-architecture.md §3.10). The job itself runs in a route handler, where caching works as usual.
 */
const RUN_HOUR_VN = 8;
const VN_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;
const START_DELAY_MS = 2 * 60_000;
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

export function isDailyRequest(request: Request): boolean {
  const expected = globalForTimer.dailyJobKey;
  const given = request.headers.get(KEY_HEADER);
  if (!expected || !given || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

async function callJob(key: string) {
  const url = `http://127.0.0.1:${process.env.PORT || 3000}/api/cron/daily`;
  try {
    const response = await fetch(url, { method: "POST", headers: { [KEY_HEADER]: key } });
    console.log(`[daily] ${response.status} ${await response.text()}`);
  } catch (error) {
    console.error("[daily] could not run:", error instanceof Error ? error.message : "unknown error");
  }
}

export function startDailyTimer() {
  if (globalForTimer.dailyJobKey) return;
  const key = randomUUID();
  globalForTimer.dailyJobKey = key;
  const schedule = () => {
    setTimeout(() => {
      void callJob(key);
      schedule();
    }, msUntilNextRun(Date.now())).unref();
  };
  if (missedToday(Date.now())) setTimeout(() => void callJob(key), START_DELAY_MS).unref();
  schedule();
}
