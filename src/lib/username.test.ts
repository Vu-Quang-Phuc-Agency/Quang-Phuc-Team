import { describe, expect, it } from "vitest";
import { suggestUsername, usernameSchema } from "./username";

describe("suggestUsername", () => {
  it("strips Vietnamese accents", () => {
    expect(suggestUsername("Nguyễn Đức Ẩn", new Set())).toBe("nguyenducan");
  });

  it("adds the next free number when taken", () => {
    expect(suggestUsername("Văn An", new Set(["vanan", "vanan2"]))).toBe("vanan3");
  });

  it("always returns a valid username", () => {
    for (const name of ["Ý", "🎬🎬", "A".repeat(80), "Trần  Thị-Bé"]) {
      const taken = new Set([suggestUsername(name, new Set())]);
      expect(usernameSchema.safeParse(suggestUsername(name, taken)).success).toBe(true);
    }
  });
});
