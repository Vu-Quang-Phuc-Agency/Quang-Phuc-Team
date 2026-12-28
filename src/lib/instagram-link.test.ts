import { describe, expect, it } from "vitest";
import {
  extractInstagramSessionId,
  isAllowedInstagramMediaUrl,
  isInstagramUrl,
  normalizeInstagramUrl,
  parseInstagramUrl,
  shortcodeToMediaId,
} from "@/lib/instagram-link";

describe("parseInstagramUrl & normalizeInstagramUrl", () => {
  it("accepts standard post, reel, reels, tv, username-prefixed, and share links", () => {
    expect(parseInstagramUrl("https://www.instagram.com/p/C8abcDEF123/?igsh=xyz&img_index=2")).toEqual({
      kind: "p",
      shortcode: "C8abcDEF123",
      canonicalUrl: "https://www.instagram.com/p/C8abcDEF123/",
    });
    expect(parseInstagramUrl("https://instagram.com/reel/C8abcDEF123/")).toEqual({
      kind: "reel",
      shortcode: "C8abcDEF123",
      canonicalUrl: "https://www.instagram.com/reel/C8abcDEF123/",
    });
    expect(parseInstagramUrl("https://m.instagram.com/reels/C8abcDEF123")).toEqual({
      kind: "reel",
      shortcode: "C8abcDEF123",
      canonicalUrl: "https://www.instagram.com/reel/C8abcDEF123/",
    });
    expect(parseInstagramUrl("https://www.instagram.com/quangphuc.team/p/C8abcDEF123/")).toEqual({
      kind: "p",
      shortcode: "C8abcDEF123",
      canonicalUrl: "https://www.instagram.com/p/C8abcDEF123/",
    });
    expect(parseInstagramUrl("instagram.com/tv/C8abcDEF123")).toEqual({
      kind: "tv",
      shortcode: "C8abcDEF123",
      canonicalUrl: "https://www.instagram.com/tv/C8abcDEF123/",
    });
    expect(parseInstagramUrl("https://www.instagram.com/share/p/BA12345678")).toEqual({
      kind: "share",
      canonicalUrl: "https://www.instagram.com/share/p/BA12345678/",
    });
    expect(normalizeInstagramUrl("https://instagr.am/p/C8abcDEF123")).toBe("https://www.instagram.com/p/C8abcDEF123/");
  });

  it("rejects profile links, stories, explore, non-https, and lookalike hosts", () => {
    expect(parseInstagramUrl("https://www.instagram.com/quangphuc/")).toBeNull();
    expect(parseInstagramUrl("https://www.instagram.com/stories/quangphuc/123456789/")).toBeNull();
    expect(parseInstagramUrl("https://www.instagram.com/explore/tags/capcut/")).toBeNull();
    expect(parseInstagramUrl("http://www.instagram.com/p/C8abcDEF123/")).toBeNull();
    expect(parseInstagramUrl("https://evil-instagram.com/p/C8abcDEF123/")).toBeNull();
    expect(parseInstagramUrl("https://instagram.com.evil.io/p/C8abcDEF123/")).toBeNull();
    expect(parseInstagramUrl("javascript:alert(1)")).toBeNull();
    expect(isInstagramUrl("https://www.instagram.com/quangphuc/")).toBe(true);
    expect(isInstagramUrl("https://www.tiktok.com/@a/video/1")).toBe(false);
  });
});

describe("shortcodeToMediaId", () => {
  it("converts known Instagram shortcodes to numeric media IDs", () => {
    expect(shortcodeToMediaId("CG0UU3yl7oa")).toBe("2428655494283901466");
    expect(shortcodeToMediaId("B")).toBeNull(); // too short to be a valid shortcode
    expect(shortcodeToMediaId("AAAAAB")).toBe("1");
    expect(shortcodeToMediaId("bad!")).toBeNull();
  });
});

describe("isAllowedInstagramMediaUrl", () => {
  it("allows https Instagram and Meta CDN hosts only", () => {
    expect(isAllowedInstagramMediaUrl("https://scontent.cdninstagram.com/v/t51/1.jpg")).toBe(true);
    expect(isAllowedInstagramMediaUrl("https://scontent-sin6-2.cdninstagram.com/v/1.webp")).toBe(true);
    expect(isAllowedInstagramMediaUrl("https://instagram.fsgn5-1.fna.fbcdn.net/v/1.jpg")).toBe(true);
  });

  it("blocks http, lookalike domains, and internal hosts", () => {
    expect(isAllowedInstagramMediaUrl("http://scontent.cdninstagram.com/1.jpg")).toBe(false);
    expect(isAllowedInstagramMediaUrl("https://cdninstagram.com.evil.io/1.jpg")).toBe(false);
    expect(isAllowedInstagramMediaUrl("https://169.254.169.254/latest")).toBe(false);
    expect(isAllowedInstagramMediaUrl("https://localhost:3000/x.jpg")).toBe(false);
  });
});

describe("extractInstagramSessionId", () => {
  it("accepts empty input, raw sessionid, or a full Cookie string containing sessionid", () => {
    expect(extractInstagramSessionId("   ")).toBe("");
    expect(extractInstagramSessionId("123456789%3AabcDEF_0123%3A17%3AAYc")).toBe("123456789%3AabcDEF_0123%3A17%3AAYc");
    expect(extractInstagramSessionId("csrftoken=xyz; sessionid=123456789%3AabcDEF; ds_user_id=99")).toBe(
      "123456789%3AabcDEF",
    );
  });

  it("rejects header injection, short garbage, or invalid cookie strings", () => {
    expect(extractInstagramSessionId("abc\r\nX-Evil: 1")).toBeNull();
    expect(extractInstagramSessionId("short")).toBeNull();
    expect(extractInstagramSessionId("csrftoken=xyz; ds_user_id=123")).toBeNull();
  });
});
