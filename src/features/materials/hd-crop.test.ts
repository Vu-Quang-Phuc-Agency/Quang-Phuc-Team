import { describe, expect, it } from "vitest";
import { originalCropBox } from "./hd-crop";

describe("originalCropBox", () => {
  it("cuts a centered 9:16 window from a 3:4 photo", () => {
    expect(originalCropBox(3000, 4000, 0)).toEqual({ left: 375, top: 0, width: 2250, height: 4000 });
  });

  it("keeps the whole height of a wide photo and centers across", () => {
    const box = originalCropBox(4000, 3000, 50);
    expect(box).toEqual({ left: 1156, top: 0, width: 1688, height: 3000 });
  });

  it("moves the window of a very tall picture with the position", () => {
    expect(originalCropBox(2160, 5000, 0)).toEqual({ left: 0, top: 0, width: 2160, height: 3840 });
    expect(originalCropBox(2160, 5000, 100)).toEqual({ left: 0, top: 1160, width: 2160, height: 3840 });
    expect(originalCropBox(2160, 5000, 50)).toEqual({ left: 0, top: 580, width: 2160, height: 3840 });
  });

  it("takes the whole picture when the original is already 1080×1920", () => {
    expect(originalCropBox(1080, 1920, 50)).toEqual({ left: 0, top: 0, width: 1080, height: 1920 });
  });

  it("gives nothing when the original is smaller than 1080×1920", () => {
    expect(originalCropBox(1000, 1778, 50)).toBeNull();
    expect(originalCropBox(800, 600, 50)).toBeNull();
    expect(originalCropBox(0, 0, 50)).toBeNull();
  });
});
