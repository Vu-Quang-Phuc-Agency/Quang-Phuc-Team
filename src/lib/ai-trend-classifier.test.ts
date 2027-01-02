import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { parseTrendClassificationJson } from "./ai-trend-classifier";

describe("parseTrendClassificationJson", () => {
  const validCategories = new Set(["cat-edit", "cat-music"]);

  it("parses fenced JSON, filters invalid category IDs, and keeps clean notes", () => {
    const raw = [
      "```json",
      JSON.stringify([
        { i: 0, keep: true, categoryId: "cat-edit", note: "Giật lag theo beat 0.3s" },
        { i: 1, keep: false, categoryId: "cat-unknown", note: "Bán hàng TikTok Shop" },
        { i: 2, keep: true, categoryId: "not-a-cat", note: "  Chuyển cảnh  mượt  " },
      ]),
      "```",
    ].join("\n");

    const map = parseTrendClassificationJson(raw, 3, validCategories);
    expect(map.get(0)).toEqual({ keep: true, categoryId: "cat-edit", note: "Giật lag theo beat 0.3s" });
    expect(map.get(1)).toEqual({ keep: false, categoryId: null, note: "Bán hàng TikTok Shop" });
    expect(map.get(2)).toEqual({ keep: true, categoryId: null, note: "Chuyển cảnh mượt" });
  });

  it("fails open when model drops over 70% of a batch", () => {
    const raw = JSON.stringify([
      { i: 0, keep: false, categoryId: null, note: "" },
      { i: 1, keep: false, categoryId: null, note: "" },
      { i: 2, keep: false, categoryId: null, note: "" },
      { i: 3, keep: false, categoryId: null, note: "" },
    ]);

    const map = parseTrendClassificationJson(raw, 4, validCategories);
    expect([...map.values()].every((v) => v.keep)).toBe(true);
  });

  it("returns an empty map for malformed output", () => {
    expect(parseTrendClassificationJson("sorry cannot help", 3, validCategories).size).toBe(0);
  });
});
