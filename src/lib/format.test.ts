import { describe, expect, it } from "vitest";
import {
  dayKeyInVietnam,
  formatCompact,
  formatDate,
  formatDayHeading,
  formatNumber,
  formatRelative,
  formatTime,
} from "./format";

describe("format", () => {
  it("formats dates in GMT+7", () => {
    const utcLateNight = new Date("2026-11-21T20:30:00Z"); // 03:30 on 22/11 in Vietnam
    expect(formatDate(utcLateNight)).toBe("22/11/2026");
    expect(formatTime(utcLateNight)).toBe("03:30");
  });

  it("formats numbers the Vietnamese way", () => {
    expect(formatNumber(12500)).toBe("12.500");
    expect(formatCompact(999)).toBe("999");
    expect(formatCompact(1234)).toBe("1,2K");
    expect(formatCompact(3_456_789)).toBe("3,4M");
    expect(formatCompact(1_100_000_000)).toBe("1,1B");
  });

  it("formats relative time", () => {
    const now = new Date("2026-11-21T10:00:00Z");
    expect(formatRelative(new Date("2026-11-21T09:59:30Z"), now)).toBe("Vừa xong");
    expect(formatRelative(new Date("2026-11-01T10:00:00Z"), now)).toBe("01/11/2026");
    expect(formatRelative(new Date("2026-11-21T09:28:00Z"), now)).toBe("32 phút trước");
    // 23:00 on 20/11 and 01:00 on 21/11 in Vietnam, both 20/11 in UTC.
    expect(formatRelative(new Date("2026-11-20T16:00:00Z"), now)).toBe("Hôm qua");
    expect(formatRelative(new Date("2026-11-20T18:00:00Z"), now)).toBe("16 giờ trước");
  });
});

describe("day grouping labels", () => {
  // 2026-12-26 09:00 in Vietnam (02:00 UTC), a Saturday.
  const now = new Date("2026-12-26T02:00:00Z");

  it("groups by the Vietnam calendar day", () => {
    expect(dayKeyInVietnam(new Date("2026-12-25T17:30:00Z"))).toBe("2026-12-26");
    expect(dayKeyInVietnam(new Date("2026-12-25T16:59:00Z"))).toBe("2026-12-25");
  });

  it("names today, yesterday, then weekday and date", () => {
    expect(formatDayHeading("2026-12-26", now)).toBe("Hôm nay");
    expect(formatDayHeading("2026-12-25", now)).toBe("Hôm qua");
    expect(formatDayHeading("2026-12-21", now)).toBe("Thứ Hai, 21/12");
    expect(formatDayHeading("2025-12-21", now)).toBe("Chủ nhật, 21/12/2025");
  });
});
