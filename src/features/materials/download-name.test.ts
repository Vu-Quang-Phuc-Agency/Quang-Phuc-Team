import { describe, expect, it } from "vitest";
import { materialDownloadName } from "./download-name";

describe("materialDownloadName", () => {
  it("uses a neutral name built from the file id", () => {
    expect(materialDownloadName("1f2e3d4c-aaaa-bbbb-cccc-ddddeeeeffff")).toBe("tu-lieu-9x16-1f2e3d4c.jpg");
  });

  it("never contains a title or original file name", () => {
    const name = materialDownloadName("0123456789abcdef");
    expect(name).not.toMatch(/[^a-z0-9.\-]/i);
    expect(name.endsWith(".jpg")).toBe(true);
  });
});
