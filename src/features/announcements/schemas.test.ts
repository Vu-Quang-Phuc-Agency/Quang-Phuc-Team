import { describe, expect, it } from "vitest";
import { announcementSchema } from "./schemas";

describe("announcementSchema", () => {
  it("accepts a title with an internal link", () => {
    const parsed = announcementSchema.parse({ title: "  Họp team  ", body: "Tối nay 8h", link: "/trends" });
    expect(parsed).toEqual({ title: "Họp team", body: "Tối nay 8h", link: "/trends" });
  });

  it("lets body and link stay empty", () => {
    expect(announcementSchema.parse({ title: "Chào cả nhà" })).toEqual({ title: "Chào cả nhà", body: "", link: "" });
  });

  it("refuses links to other sites", () => {
    for (const link of ["https://example.com", "//example.com", "trends", "javascript:alert(1)"]) {
      expect(announcementSchema.safeParse({ title: "x", link }).success).toBe(false);
    }
  });

  it("limits the title and body length", () => {
    expect(announcementSchema.safeParse({ title: "" }).success).toBe(false);
    expect(announcementSchema.safeParse({ title: "a".repeat(121) }).success).toBe(false);
    expect(announcementSchema.safeParse({ title: "a", body: "b".repeat(1001) }).success).toBe(false);
  });
});
