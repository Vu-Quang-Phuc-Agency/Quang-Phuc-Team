import { describe, expect, it } from "vitest";
import {
  isDailyRequest,
  missedToday,
  msUntilNextRun,
  msUntilNextTrendScan,
  trendSlotKeyInVietnam,
} from "./daily-timer";

const HOUR = 3_600_000;
const at = (vietnamTime: string) => Date.parse(`2027-01-02T${vietnamTime}+07:00`);

describe("daily timer", () => {
  it("waits until 08:00 Vietnam time", () => {
    expect(msUntilNextRun(at("07:00:00"))).toBe(HOUR);
    expect(msUntilNextRun(at("00:00:00"))).toBe(8 * HOUR);
    expect(msUntilNextRun(at("08:00:00"))).toBe(24 * HOUR);
    expect(msUntilNextRun(at("23:00:00"))).toBe(9 * HOUR);
  });

  it("catches up only when 08:00 has passed", () => {
    expect(missedToday(at("07:59:00"))).toBe(false);
    expect(missedToday(at("00:30:00"))).toBe(false);
    expect(missedToday(at("08:01:00"))).toBe(true);
    expect(missedToday(at("23:59:00"))).toBe(true);
  });

  it("schedules TikTok trend scans at 08:00 and 20:00 Vietnam time", () => {
    expect(msUntilNextTrendScan(at("07:00:00"))).toBe(HOUR);
    expect(msUntilNextTrendScan(at("08:00:00"))).toBe(12 * HOUR);
    expect(msUntilNextTrendScan(at("19:00:00"))).toBe(HOUR);
    expect(msUntilNextTrendScan(at("20:00:00"))).toBe(12 * HOUR);
    expect(msUntilNextTrendScan(at("23:00:00"))).toBe(9 * HOUR);
  });

  it("computes the active Vietnam trend scan slot key", () => {
    expect(trendSlotKeyInVietnam(at("07:59:00"))).toBeNull();
    expect(trendSlotKeyInVietnam(at("08:00:00"))).toBe("2027-01-02-08");
    expect(trendSlotKeyInVietnam(at("19:59:00"))).toBe("2027-01-02-08");
    expect(trendSlotKeyInVietnam(at("20:00:00"))).toBe("2027-01-02-20");
    expect(trendSlotKeyInVietnam(at("23:59:00"))).toBe("2027-01-02-20");
  });

  it("refuses calls while no timer is running", () => {
    expect(isDailyRequest(new Request("http://localhost/api/cron/daily", { headers: { "x-daily-key": "" } }))).toBe(
      false,
    );
  });
});
