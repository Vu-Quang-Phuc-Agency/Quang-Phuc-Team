import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIKTOK_TREND_CONFIG,
  normalizeHashtag,
  normalizeTikTokTrendConfig,
  tiktokTrendConfigSchema,
} from "./tiktok-trend-config";

describe("normalizeHashtag", () => {
  it("strips leading hashes, trims, and lowercases valid tags", () => {
    expect(normalizeHashtag(" #CapCutVN ")).toBe("capcutvn");
    expect(normalizeHashtag("nhac_hay_2027")).toBe("nhac_hay_2027");
  });

  it("rejects empty, too short, or punctuation-heavy tags", () => {
    expect(normalizeHashtag("#")).toBeNull();
    expect(normalizeHashtag("a")).toBeNull();
    expect(normalizeHashtag("bad tag!")).toBeNull();
  });
});

describe("tiktokTrendConfigSchema & normalizeTikTokTrendConfig", () => {
  it("falls back to defaults when stored value is missing or malformed", () => {
    expect(normalizeTikTokTrendConfig(null)).toEqual(DEFAULT_TIKTOK_TREND_CONFIG);
    expect(normalizeTikTokTrendConfig("broken")).toEqual(DEFAULT_TIKTOK_TREND_CONFIG);
  });

  it("normalizes and dedupes hashtags and watchlist handles", () => {
    const parsed = tiktokTrendConfigSchema.parse({
      hashtags: [
        { tag: "#CapCut", enabled: true },
        { tag: "capcut", enabled: false },
        { tag: "editvn", challengeId: "123456", enabled: true },
      ],
      watchlistAuthors: ["@CreatorA", "https://www.tiktok.com/@creatora", "https://www.tiktok.com/@editor_b/"],
      maxAgeDays: 14,
      minViews: 50_000,
      itemsPerSource: 12,
      autoScanEnabled: false,
      autoDetectSounds: true,
      aiFilterEnabled: true,
    });

    expect(parsed.hashtags).toEqual([
      { tag: "capcut", challengeId: "1663935709411330", enabled: true },
      { tag: "editvn", challengeId: "123456", enabled: true },
    ]);
    expect(parsed.watchlistAuthors).toEqual(["creatora", "editor_b"]);
    expect(parsed.maxAgeDays).toBe(14);
    expect(parsed.minViews).toBe(50_000);
    expect(parsed.autoScanEnabled).toBe(false);
  });
});
