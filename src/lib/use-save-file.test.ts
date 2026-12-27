import { describe, expect, it } from "vitest";
import { fileNameFromDisposition } from "./use-save-file";

describe("fileNameFromDisposition", () => {
  it("prefers the UTF-8 name so Vietnamese titles survive", () => {
    const header = `attachment; filename="365 XOAY - Dieu.mp4"; filename*=UTF-8''${encodeURIComponent("365 XOAY - Điều.mp4")}`;
    expect(fileNameFromDisposition(header, "x")).toBe("365 XOAY - Điều.mp4");
  });

  it("falls back to the plain name, then to the given name", () => {
    expect(fileNameFromDisposition('attachment; filename="tu-lieu.zip"', "x")).toBe("tu-lieu.zip");
    expect(fileNameFromDisposition("attachment; filename*=UTF-8''%E0%A4%A", "anh.jpg")).toBe("anh.jpg");
    expect(fileNameFromDisposition(null, "anh.jpg")).toBe("anh.jpg");
  });
});
