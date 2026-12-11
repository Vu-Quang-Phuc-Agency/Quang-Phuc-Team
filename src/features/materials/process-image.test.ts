import { describe, expect, it } from "vitest";
import { computeDrawRect, TARGET_HEIGHT, TARGET_WIDTH } from "./process-image";

describe("computeDrawRect", () => {
  it("crops a landscape source to fill the 9:16 frame", () => {
    const rect = computeDrawRect(1920, 1080, "crop", 50);
    expect(rect.height).toBe(TARGET_HEIGHT);
    expect(rect.width).toBeGreaterThan(TARGET_WIDTH);
    expect(rect.y).toBe(0);
    expect(rect.x).toBeLessThan(0);
  });

  it("fits a portrait source inside the frame with dark bars on the sides", () => {
    const rect = computeDrawRect(1080, 2400, "fit", 50);
    expect(rect.width).toBeLessThan(TARGET_WIDTH);
    expect(rect.height).toBe(TARGET_HEIGHT);
    expect(rect.x).toBeGreaterThan(0);
    expect(rect.y).toBe(0);
  });

  it("moves the crop window vertically from top to bottom", () => {
    const source = { width: 1080, height: 2400 };
    const top = computeDrawRect(source.width, source.height, "crop", 0);
    const middle = computeDrawRect(source.width, source.height, "crop", 50);
    const bottom = computeDrawRect(source.width, source.height, "crop", 100);
    expect(top.y).toBeCloseTo(0);
    expect(middle.y).toBeLessThan(0);
    expect(bottom.y).toBeLessThan(middle.y);
    expect(bottom.y + bottom.height).toBeCloseTo(TARGET_HEIGHT);
  });

  it("keeps a source with the exact 9:16 ratio unchanged", () => {
    const rect = computeDrawRect(1080, 1920, "crop", 30);
    expect(rect).toEqual({ x: 0, y: 0, width: TARGET_WIDTH, height: TARGET_HEIGHT });
  });

  it("is defensive about invalid dimensions", () => {
    expect(computeDrawRect(0, 0, "crop", 50)).toEqual({
      x: 0,
      y: 0,
      width: TARGET_WIDTH,
      height: TARGET_HEIGHT,
    });
  });
});
