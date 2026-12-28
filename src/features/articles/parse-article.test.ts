import { describe, expect, it } from "vitest";
import { inlineMediaIds, mediaToken, parseArticleBody, removeMediaLines } from "./parse-article";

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
      { type: "list", ordered: false, start: 1, items: ["Dòng một", "Dòng hai"] },
      { type: "list", ordered: true, start: 1, items: ["Bước một", "Bước hai"] },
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

  it("parses an inline image/video line into a media block", () => {
    const id = "0b9c2f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f";
    const blocks = parseArticleBody(["Trước", "![Bấm tạo dự án mới](" + id.toUpperCase() + ")", "Sau"].join("\n"));
    expect(blocks).toEqual([
      { type: "paragraph", text: "Trước" },
      { type: "media", fileId: id, caption: "Bấm tạo dự án mới" },
      { type: "paragraph", text: "Sau" },
    ]);
  });

  it("keeps non-file image syntax as plain text", () => {
    expect(parseArticleBody("![x](https://example.com/a.png)")).toEqual([
      { type: "paragraph", text: "![x](https://example.com/a.png)" },
    ]);
  });

  it("keeps counting a numbered list split by a media line", () => {
    const id = "0b9c2f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f";
    const body = ["1. Một", "", `![Ảnh](${id})`, "", "2. Hai", "3. Ba"].join("\n");
    expect(parseArticleBody(body)).toEqual([
      { type: "list", ordered: true, start: 1, items: ["Một"] },
      { type: "media", fileId: id, caption: "Ảnh" },
      { type: "list", ordered: true, start: 2, items: ["Hai", "Ba"] },
    ]);
  });
});

describe("inline media helpers", () => {
  const id = "0b9c2f4e-1d2a-4c3b-9e8f-7a6b5c4d3e2f";

  it("builds a token without brackets or line breaks in the caption", () => {
    expect(mediaToken(id, "Ảnh [1]\nbước")).toBe(`![Ảnh  1  bước](${id})`);
  });

  it("lists placed ids and removes a placement", () => {
    const body = ["# A", "", mediaToken(id, "Ảnh"), "", "Đoạn"].join("\n");
    expect(inlineMediaIds(body)).toEqual([id]);
    expect(removeMediaLines(body, id)).toBe("# A\n\nĐoạn");
  });
});
