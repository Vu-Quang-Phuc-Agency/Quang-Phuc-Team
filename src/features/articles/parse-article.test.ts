import { describe, expect, it } from "vitest";
import { parseArticleBody } from "./parse-article";

describe("parseArticleBody", () => {
  it("parses headings, lists, quotes and dividers", () => {
    const blocks = parseArticleBody(
      [
        "# Tiêu đề",
        "",
        "## Quy định",
        "- Dòng một",
        "- Dòng hai",
        "",
        "1. Bước một",
        "2. Bước hai",
        "",
        "> Ghi chú",
        "",
        "---",
      ].join("\n"),
    );
    expect(blocks).toEqual([
      { type: "heading", level: 1, text: "Tiêu đề" },
      { type: "heading", level: 2, text: "Quy định" },
      { type: "list", ordered: false, items: ["Dòng một", "Dòng hai"] },
      { type: "list", ordered: true, items: ["Bước một", "Bước hai"] },
      { type: "quote", text: "Ghi chú" },
      { type: "divider" },
    ]);
  });

  it("joins consecutive lines into one paragraph and splits at block starts", () => {
    const blocks = parseArticleBody("Dòng đầu\nDòng tiếp theo\n\n## Mục mới\nNội dung");
    expect(blocks).toEqual([
      { type: "paragraph", text: "Dòng đầu Dòng tiếp theo" },
      { type: "heading", level: 2, text: "Mục mới" },
      { type: "paragraph", text: "Nội dung" },
    ]);
  });

  it("handles empty input", () => {
    expect(parseArticleBody("")).toEqual([]);
  });
});
