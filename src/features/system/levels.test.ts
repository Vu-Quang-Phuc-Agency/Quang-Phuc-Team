import { describe, expect, it } from "vitest";
import { backupState, daysUntil, expiryLevel, usageLevel } from "./levels";

describe("daysUntil", () => {
  it("counts calendar days, across a year end and after expiry", () => {
    expect(daysUntil("2027-01-02", "2027-01-02")).toBe(0);
    expect(daysUntil("2027-01-01", "2026-12-31")).toBe(1);
    expect(daysUntil("2027-12-10", "2027-01-02")).toBe(342);
    expect(daysUntil("2026-12-30", "2027-01-02")).toBe(-3);
  });
});

describe("backupState", () => {
  it("separates fresh, outdated and missing copies", () => {
    const now = Date.parse("2027-01-20T00:00:00Z");
    expect(backupState({ at: "2027-01-10T00:00:00Z", ok: true }, now)).toBe("yes");
    expect(backupState({ at: "2027-01-02T00:00:00Z", ok: true }, now)).toBe("old");
    expect(backupState({ at: "2027-01-19T00:00:00Z", ok: false }, now)).toBe("no");
    expect(backupState(null, now)).toBe("no");
  });
});

describe("expiryLevel", () => {
  it("turns yellow under 30 days and red under 7 days", () => {
    expect(expiryLevel(30)).toBe("ok");
    expect(expiryLevel(29)).toBe("warning");
    expect(expiryLevel(7)).toBe("warning");
    expect(expiryLevel(6)).toBe("danger");
    expect(expiryLevel(-1)).toBe("danger");
    expect(expiryLevel(null)).toBe("unknown");
  });
});

describe("usageLevel", () => {
  it("turns yellow from 80% and red from 95%", () => {
    expect(usageLevel(79, 100)).toBe("ok");
    expect(usageLevel(80, 100)).toBe("warning");
    expect(usageLevel(95, 100)).toBe("danger");
    expect(usageLevel(null, 100)).toBe("unknown");
  });
});
