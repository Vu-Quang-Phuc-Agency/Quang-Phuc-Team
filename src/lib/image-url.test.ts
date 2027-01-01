import { describe, expect, it } from "vitest";
import { fileImageUrl, isImageWidth, resizedSrc } from "./image-url";

const ID = "1a08b3ff-1496-40ea-bc6b-1a2c7d5e6f70";

describe("image urls", () => {
  it("only accepts the fixed widths", () => {
    expect(isImageWidth(480)).toBe(true);
    expect(isImageWidth(481)).toBe(false);
    expect(isImageWidth(Number.NaN)).toBe(false);
  });

  it("builds a small-copy address", () => {
    expect(fileImageUrl(ID, 480)).toBe(`/api/files/${ID}?w=480`);
  });

  it("leaves addresses it does not own unchanged", () => {
    expect(resizedSrc(`/api/files/${ID}`, 160)).toBe(`/api/files/${ID}?w=160`);
    expect(resizedSrc("https://p16.tiktokcdn.com/a.jpg", 160)).toBe("https://p16.tiktokcdn.com/a.jpg");
    expect(resizedSrc(`/api/files/${ID}?download=1`, 160)).toBe(`/api/files/${ID}?download=1`);
  });
});
