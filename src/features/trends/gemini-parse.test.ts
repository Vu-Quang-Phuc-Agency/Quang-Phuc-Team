import { describe, expect, it } from "vitest";
import {
  GEMINI_MAX_TRENDS,
  buildGeminiPrompt,
  extractJsonObject,
  geminiTrendUrl,
  hashtagSlug,
  parseGeminiTrends,
  tiktokVideoUrl,
  trendKey,
} from "./gemini-parse";

const answer = (trends: unknown[]) => `Đây là kết quả:\n\`\`\`json\n${JSON.stringify({ trends })}\n\`\`\`\nHết.`;

describe("extractJsonObject", () => {
  it("reads JSON wrapped in fences and text", () => {
    expect(extractJsonObject('Kết quả: {"a": 1} xong')).toEqual({ a: 1 });
    expect(extractJsonObject('```json\n{"trends": []}\n```')).toEqual({ trends: [] });
  });

  it("returns null for broken or missing JSON", () => {
    expect(extractJsonObject("không có gì")).toBeNull();
    expect(extractJsonObject('{"trends": [')).toBeNull();
  });
});

describe("parseGeminiTrends", () => {
  it("keeps valid trends, drops broken ones and bad links", () => {
    const trends = parseGeminiTrends(
      answer([
        {
          kind: "sound",
          name: "Nhạc Hay Mỗi Ngày",
          description: "Bài đang hot",
          hashtags: ["#nhachaymoingay", 5],
          videoUrls: ["https://www.tiktok.com/@a.b/video/7451234567890123456", "http://insecure.example", "rác"],
          sourceUrls: ["https://news.example/trend"],
        },
        { kind: "meme", name: "sai loại" },
        { kind: "edit", name: "" },
        { kind: "hashtag", name: "#capcutmaster" },
      ]),
    );
    expect(trends).toHaveLength(2);
    expect(trends[0]).toMatchObject({
      kind: "sound",
      hashtags: ["#nhachaymoingay"],
      videoUrls: ["https://www.tiktok.com/@a.b/video/7451234567890123456"],
      sourceUrls: ["https://news.example/trend"],
    });
    expect(trends[1]).toMatchObject({ kind: "hashtag", description: "", videoUrls: [], sourceUrls: [] });
  });

  it("merges duplicates by kind and name, and caps the list", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ kind: "edit", name: `Trend ${i}` }));
    expect(parseGeminiTrends(answer(many))).toHaveLength(GEMINI_MAX_TRENDS);
    const dupes = [
      { kind: "edit", name: "Hiệu ứng Lửa" },
      { kind: "edit", name: "hieu ung lua" },
      { kind: "sound", name: "Hiệu ứng lửa" },
    ];
    expect(parseGeminiTrends(answer(dupes))).toHaveLength(2);
  });

  it("returns nothing when the answer has no trends list", () => {
    expect(parseGeminiTrends("Xin lỗi, tôi không tìm thấy.")).toEqual([]);
    expect(parseGeminiTrends('{"items": []}')).toEqual([]);
  });
});

describe("links", () => {
  it("builds stable links from names", () => {
    expect(trendKey("  Nhạc  Hay Mỗi Ngày ")).toBe("nhac hay moi ngay");
    expect(hashtagSlug("#CapCut Master")).toBe("capcutmaster");
    expect(hashtagSlug("#")).toBeNull();
    expect(geminiTrendUrl({ kind: "hashtag", name: "#NhacHayMoiNgay" })).toBe(
      "https://www.tiktok.com/tag/nhachaymoingay",
    );
    expect(geminiTrendUrl({ kind: "sound", name: "Đi Đâu Cũng Được" })).toBe(
      "https://www.tiktok.com/search/video?q=di%20dau%20cung%20duoc",
    );
  });

  it("accepts only canonical TikTok video links", () => {
    expect(tiktokVideoUrl("https://m.tiktok.com/@user.name/video/7451234567890123456?lang=vi")).toBe(
      "https://www.tiktok.com/@user.name/video/7451234567890123456",
    );
    expect(tiktokVideoUrl("https://www.tiktok.com/@user/photo/7451234567890123456")).toBeNull();
    expect(tiktokVideoUrl("https://evil.example/@user/video/7451234567890123456")).toBeNull();
    expect(tiktokVideoUrl("http://www.tiktok.com/@user/video/7451234567890123456")).toBeNull();
  });

  it("asks for Vietnam trends of the last 7 days with the followed hashtags", () => {
    const prompt = buildGeminiPrompt(new Date("2026-12-28T03:00:00Z"));
    expect(prompt).toContain("7 ngày");
    expect(prompt).toContain("#nhachaymoingay");
    expect(prompt).toContain('"trends"');
  });
});
