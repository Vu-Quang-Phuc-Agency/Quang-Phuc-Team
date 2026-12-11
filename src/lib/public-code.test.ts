import { describe, expect, it } from "vitest";
import { generatePublicCode } from "./public-code";

describe("generatePublicCode", () => {
  it("uses the requested prefix and current date", () => {
    const code = generatePublicCode("HS", new Date(2026, 11, 11));
    expect(code).toMatch(/^HS-261211-[A-HJ-NP-Z2-9]{6}$/);
  });

  it("uses a different prefix for feedback codes", () => {
    expect(generatePublicCode("PB", new Date(2027, 0, 5))).toMatch(/^PB-270105-/);
  });

  it("avoids ambiguous characters in the suffix", () => {
    for (let i = 0; i < 50; i += 1) {
      const suffix = generatePublicCode("HS").split("-").at(-1);
      expect(suffix).not.toMatch(/[IO01]/);
    }
  });
});
