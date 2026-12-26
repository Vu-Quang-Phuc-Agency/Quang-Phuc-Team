import { describe, expect, it } from "vitest";
import { categoryFilterOptions, categoryLabel, matchesCategory, UNCATEGORIZED_LABEL } from "./categories";

const people = { id: "a", name: "Ảnh người" };
const scenery = { id: "b", name: "Ảnh cảnh" };
const categories = [people, scenery];

describe("categoryLabel", () => {
  it("names known categories and falls back to uncategorized", () => {
    expect(categoryLabel(categories, "a")).toBe("Ảnh người");
    expect(categoryLabel(categories, null)).toBe(UNCATEGORIZED_LABEL);
    expect(categoryLabel(categories, "deleted")).toBe(UNCATEGORIZED_LABEL);
  });
});

describe("matchesCategory", () => {
  it("matches all, a category, or items without a known category", () => {
    expect(matchesCategory(categories, "a", "all")).toBe(true);
    expect(matchesCategory(categories, "a", "a")).toBe(true);
    expect(matchesCategory(categories, "a", "b")).toBe(false);
    expect(matchesCategory(categories, null, "none")).toBe(true);
    expect(matchesCategory(categories, "deleted", "none")).toBe(true);
    expect(matchesCategory(categories, "a", "none")).toBe(false);
  });
});

describe("categoryFilterOptions", () => {
  const rows = [{ categoryId: "a" }, { categoryId: "a" }, { categoryId: null }];

  it("counts items per category and adds uncategorized only when used", () => {
    expect(categoryFilterOptions(categories, rows, { hideEmpty: false })).toEqual([
      { value: "all", label: "Tất cả", count: 3 },
      { value: "a", label: "Ảnh người", count: 2 },
      { value: "b", label: "Ảnh cảnh", count: 0 },
      { value: "none", label: UNCATEGORIZED_LABEL, count: 1 },
    ]);
    expect(categoryFilterOptions(categories, [{ categoryId: "b" }], { hideEmpty: false }).at(-1)?.value).toBe("b");
  });

  it("hides empty categories for members", () => {
    const values = categoryFilterOptions(categories, rows, { hideEmpty: true }).map((option) => option.value);
    expect(values).toEqual(["all", "a", "none"]);
  });
});
