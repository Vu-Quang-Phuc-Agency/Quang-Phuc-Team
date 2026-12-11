import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isAllowedPinterestImageUrl, normalizePinterestUrl, pinterestImageFallback } from "./pinterest";

describe("normalizePinterestUrl", () => {
  it("normalizes board, profile and short links", () => {
    expect(normalizePinterestUrl("pinterest.com/team/board")).toBe("https://www.pinterest.com/team/board/");
    expect(normalizePinterestUrl("https://ca.pinterest.com/team/board/?utm_source=x")).toBe(
      "https://www.pinterest.com/team/board/",
    );
    expect(normalizePinterestUrl("https://www.pinterest.com/team/board/section/")).toBe(
      "https://www.pinterest.com/team/board/section/",
    );
    expect(normalizePinterestUrl("https://www.pinterest.com/team/")).toBe("https://www.pinterest.com/team/");
    expect(normalizePinterestUrl("https://pin.it/qE6EVbZB2")).toBe("https://pin.it/qE6EVbZB2");
    expect(normalizePinterestUrl("https://pin.it/qE6EVbZB2/?utm_source=x")).toBe("https://pin.it/qE6EVbZB2");
  });

  it("rejects pins, searches, empty links and foreign hosts", () => {
    expect(() => normalizePinterestUrl("https://www.pinterest.com/pin/123/")).toThrow();
    expect(() => normalizePinterestUrl("https://www.pinterest.com/search/pins/?q=capcut")).toThrow();
    expect(() => normalizePinterestUrl("https://pinterest.example.com/team/board/")).toThrow();
    expect(() => normalizePinterestUrl("https://pin.it/")).toThrow();
    expect(() => normalizePinterestUrl("")).toThrow();
  });
});

describe("isAllowedPinterestImageUrl", () => {
  it("accepts only image CDN paths used by the importer", () => {
    expect(
      isAllowedPinterestImageUrl("https://i.pinimg.com/1200x/76/60/de/7660de45c8a1c1cedba474627e2f432f.jpg"),
    ).not.toBeNull();
    expect(
      isAllowedPinterestImageUrl("https://i.pinimg.com/originals/76/60/de/7660de45c8a1c1cedba474627e2f432f.png"),
    ).not.toBeNull();
    expect(
      isAllowedPinterestImageUrl("https://i.pinimg.com/75x75_RS/76/60/de/7660de45c8a1c1cedba474627e2f432f.jpg"),
    ).toBeNull();
    expect(
      isAllowedPinterestImageUrl("https://evil.example.com/1200x/76/60/de/7660de45c8a1c1cedba474627e2f432f.jpg"),
    ).toBeNull();
    expect(
      isAllowedPinterestImageUrl("http://i.pinimg.com/1200x/76/60/de/7660de45c8a1c1cedba474627e2f432f.jpg"),
    ).toBeNull();
  });

  it("offers a smaller fallback for 1200x images", () => {
    const url = isAllowedPinterestImageUrl("https://i.pinimg.com/1200x/76/60/de/7660de45c8a1c1cedba474627e2f432f.jpg");
    expect(url).not.toBeNull();
    expect(pinterestImageFallback(url!)?.toString()).toContain("/736x/");
  });
});
