import { describe, expect, it } from "vitest";
import { extractCapcutLinks, hasTeamTag, isCapcutUrl, isCapcutVideoUrl, parseCapcutLink } from "./capcut-links";

const ID = "7713281284424027393";

describe("parseCapcutLink", () => {
  it("reads the id from every long link form", () => {
    for (const link of [
      `https://www.capcut.com/vi-vn/template-detail/NH%E1%BA%A0C-CH%C3%81Y/${ID}`,
      `https://www.capcut.com/template-detail/${ID}?use_new_ui=0&template_id=${ID}`,
      `capcut.com/template-detail/${ID}/`,
      `http://www.capcut.com/template-detail/${ID}`,
    ]) {
      expect(parseCapcutLink(link)).toEqual({ kind: "template", id: ID });
    }
  });

  it("accepts app short links and drops their query", () => {
    expect(parseCapcutLink("https://www.capcut.com/tv2/ZStJ4ubEE/?x=1")).toEqual({
      kind: "short",
      url: "https://www.capcut.com/tv2/ZStJ4ubEE/",
    });
    expect(parseCapcutLink("https://www.capcut.com/t/Zs8abcde/")?.kind).toBe("short");
  });

  it("rejects other sites, lookalikes and other CapCut pages", () => {
    for (const link of [
      `https://evil.com/template-detail/${ID}`,
      `https://capcut.com.evil.com/template-detail/${ID}`,
      `https://notcapcut.com/template-detail/${ID}`,
      `https://user@capcut.com/template-detail/${ID}`,
      `https://www.capcut.com:8443/template-detail/${ID}`,
      "https://www.capcut.com/profile/abc",
      "ftp://www.capcut.com/tv2/ZStJ4ubEE/",
      "",
    ]) {
      expect(parseCapcutLink(link)).toBeNull();
    }
  });

  it("only allows https capcut.com as a redirect target", () => {
    expect(isCapcutUrl(new URL("https://www.capcut.com/x"))).toBe(true);
    expect(isCapcutUrl(new URL("http://www.capcut.com/x"))).toBe(false);
    expect(isCapcutUrl(new URL("https://127.0.0.1/x"))).toBe(false);
  });
});

describe("extractCapcutLinks", () => {
  it("finds the link inside the text copied from the phone app", () => {
    const text =
      "I found this amazing template in CapCut. Tap the link to try it out! https://www.capcut.com/tv2/ZStJ4ubEE/ NHẠC CHÁY";
    expect(extractCapcutLinks(text)).toEqual(["https://www.capcut.com/tv2/ZStJ4ubEE/"]);
  });

  it("splits several links and removes repeats", () => {
    const text = `https://www.capcut.com/tv2/AAAAA/\nhttps://www.capcut.com/tv2/AAAAA, https://www.capcut.com/template-detail/${ID}.
      https://www.capcut.com/vi-vn/template-detail/x/${ID}`;
    expect(extractCapcutLinks(text)).toHaveLength(2);
  });

  it("returns nothing for plain text", () => {
    expect(extractCapcutLinks("chưa có link nào")).toEqual([]);
  });
});

describe("hasTeamTag", () => {
  it("matches the whole hashtag in any case", () => {
    expect(hasTeamTag("NHẠC CHÁY", "Nghĩ thôi cũng thấy nhức đầu.. | #vqpteam")).toBe(true);
    expect(hasTeamTag("#VQPTeam#xh")).toBe(true);
    expect(hasTeamTag("#vqpteam2", "#vqpteamvn", "vqpteam")).toBe(false);
  });
});

describe("isCapcutVideoUrl", () => {
  it("accepts https CapCut video hosts only", () => {
    expect(isCapcutVideoUrl("https://v16-vod.capcutvod.com/abc/6b32aeb9/video/tos/x/?a=3006")).toBe(true);
    expect(isCapcutVideoUrl("http://v16-vod.capcutvod.com/abc")).toBe(false);
    expect(isCapcutVideoUrl("https://capcutvod.com.evil.example/abc")).toBe(false);
    expect(isCapcutVideoUrl("https://user:pw@v16-vod.capcutvod.com/abc")).toBe(false);
    expect(isCapcutVideoUrl("javascript:alert(1)")).toBe(false);
  });
});
