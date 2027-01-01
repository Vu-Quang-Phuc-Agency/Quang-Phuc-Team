import { describe, expect, it } from "vitest";
import { collectAlerts } from "./alerts";

const service = (daysLeft: number | null, extra: object = {}) => ({
  id: "s1",
  name: "VPS",
  expiresAt: daysLeft === null ? null : "2027-02-01",
  daysLeft,
  level: "ok" as const,
  ...extra,
});
const collect = (input: Partial<Parameters<typeof collectAlerts>[0]>) =>
  collectAlerts({ services: [], capacity: [], backup: "yes", ...input }, "2027-01-15");

describe("collectAlerts", () => {
  it("stays quiet when nothing is close", () => {
    expect(collect({ services: [service(31), service(null)], backup: "no" })).toEqual([]);
  });

  it("gives one key per milestone, so each reminder is sent once", () => {
    const key = (days: number) => collect({ services: [service(days)] })[0]?.key;
    expect(key(30)).toBe(key(8));
    expect(key(7)).toBe(key(2));
    expect(key(1)).toBe(key(0));
    expect(new Set([key(30), key(7), key(1), key(-1)]).size).toBe(4);
  });

  it("starts over after a renewal", () => {
    const before = collect({ services: [service(5)] })[0]?.key;
    const after = collect({ services: [service(5, { expiresAt: "2028-02-01" })] })[0]?.key;
    expect(after).not.toBe(before);
  });

  it("says plainly how long is left", () => {
    const text = (days: number) => collect({ services: [service(days)] })[0]?.text;
    expect(text(7)).toBe("VPS còn 7 ngày là hết hạn.");
    expect(text(0)).toBe("VPS hết hạn hôm nay.");
    expect(text(-3)).toBe("VPS đã hết hạn 3 ngày.");
  });

  it("reports a blocked domain, full storage and an old backup", () => {
    const alerts = collect({
      services: [service(300, { name: "Tên miền", level: "danger" })],
      capacity: [
        { label: "Database Neon", used: 85, limit: 100, level: "warning" },
        { label: "Ổ đĩa VPS", used: 10, limit: 100, level: "ok" },
        { label: "Lưu lượng", used: null, limit: 100, level: "unknown" },
      ],
      backup: "old",
    });
    expect(alerts.map((alert) => alert.text)).toEqual([
      "Tên miền đang bị khóa.",
      "Database Neon đã dùng 85%.",
      "Bản sao lưu đã quá 14 ngày. Hãy mở máy tính có lịch sao lưu.",
    ]);
  });
});
