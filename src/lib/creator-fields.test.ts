import { describe, expect, it } from "vitest";
import {
  formatBirthDate,
  normalizePhone,
  optionalBirthDate,
  optionalPhone,
  requiredBirthDate,
  requiredCapcutUid,
  requiredPhone,
  requiredRegion,
} from "./creator-fields";

describe("phone", () => {
  it("stores every way of writing a number in one form", () => {
    for (const value of ["0912345678", "0912 345 678", "+84 912.345.678", "84912345678", "(+84) 0912-345-678"]) {
      expect(requiredPhone.parse(value)).toBe("0912345678");
    }
    expect(normalizePhone(normalizePhone("+84912345678"))).toBe("0912345678");
  });

  it("rejects numbers that are not Vietnamese mobiles", () => {
    for (const value of ["", "abc", "091234567", "09123456789", "0212345678", "+1 202 555 0100"]) {
      expect(requiredPhone.safeParse(value).success).toBe(false);
    }
    expect(optionalPhone.parse("")).toBe("");
  });
});

describe("CapCut UID", () => {
  it("keeps every digit of a long UID", () => {
    expect(requiredCapcutUid.parse(" 7234567890123456789 ")).toBe("7234567890123456789");
  });

  it("accepts digits only", () => {
    for (const value of ["", "12a45", "7.2e18", "-123"]) expect(requiredCapcutUid.safeParse(value).success).toBe(false);
  });
});

describe("birth date", () => {
  it("rejects impossible, future and empty dates", () => {
    for (const value of ["", "2003-02-30", "2999-01-01", "0003-05-21", "21/05/2003"]) {
      expect(requiredBirthDate.safeParse(value).success).toBe(false);
    }
    expect(requiredBirthDate.safeParse("2004-02-29").success).toBe(true);
    expect(optionalBirthDate.safeParse("").success).toBe(true);
  });

  it("formats without shifting the day", () => {
    expect(formatBirthDate("2003-05-01")).toBe("01/05/2003");
  });
});

describe("region", () => {
  it("accepts only the three regions", () => {
    expect(requiredRegion.safeParse("central").success).toBe(true);
    expect(requiredRegion.safeParse("").success).toBe(false);
    expect(requiredRegion.safeParse("west").success).toBe(false);
  });
});
