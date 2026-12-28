import { describe, expect, it } from "vitest";
import {
  challengeVideoToRawTrend,
  hasTrackedHashtag,
  selectRecentVnTrends,
  type TikwmChallengeVideo,
} from "./tiktok-challenge";

const NOW = 1_800_000_000;
const DAY = 86_400;

function video(overrides: Partial<TikwmChallengeVideo> = {}): TikwmChallengeVideo {
  return {
    region: "VN",
    video_id: "123",
    title: "Một trend CapCut #pioneertemplate #capcut #capcutpioneer",
    create_time: NOW - 2 * DAY,
    play_count: 1_000,
    cover: "https://cdn.example/cover.jpg",
    author: { unique_id: "creator" },
    music_info: { title: "Nhạc nền" },
    ...overrides,
  };
}

describe("challengeVideoToRawTrend", () => {
  it("maps a VN TikTok video to a CapCut trend", () => {
    expect(challengeVideoToRawTrend(video())).toEqual({
      type: "capcut_edit",
      url: "https://www.tiktok.com/@creator/video/123",
      title: "Một trend CapCut #pioneertemplate #capcut #capcutpioneer",
      author: "creator",
      coverUrl: "https://cdn.example/cover.jpg",
      soundName: "Nhạc nền",
      viewCount: 1_000,
      useCount: null,
      postedAt: new Date((NOW - 2 * DAY) * 1000),
      videoUrl: "https://www.tiktok.com/@creator/video/123",
    });
  });

  it("uses the origin cover and keeps the caption", () => {
    const trend = challengeVideoToRawTrend(video({ cover: "", origin_cover: "https://cdn.example/origin.jpg" }));
    expect(trend?.title).toBe("Một trend CapCut #pioneertemplate #capcut #capcutpioneer");
    expect(trend?.coverUrl).toBe("https://cdn.example/origin.jpg");
  });

  it("rejects videos that cannot be linked, are not from Vietnam, or carry no followed hashtag", () => {
    expect(challengeVideoToRawTrend(video({ region: "US" }))).toBeNull();
    expect(challengeVideoToRawTrend(video({ author: {} }))).toBeNull();
    expect(challengeVideoToRawTrend(video({ video_id: undefined }))).toBeNull();
    expect(challengeVideoToRawTrend(video({ title: "Trend mới #capcutvietnam #xuhuong" }))).toBeNull();
    expect(challengeVideoToRawTrend(video({ title: "" }))).toBeNull();
  });
});

describe("hasTrackedHashtag", () => {
  it("accepts any one of the five followed hashtags, case-insensitively", () => {
    expect(hasTrackedHashtag("Nhạc hay #NhacHayMoiNgay")).toBe(true);
    expect(hasTrackedHashtag("#capcutmaster")).toBe(true);
    expect(hasTrackedHashtag("#CapCutPioneer only")).toBe(true);
    expect(hasTrackedHashtag("#capcut")).toBe(true);
  });

  it("matches whole tags only", () => {
    expect(hasTrackedHashtag("#capcutvietnam #capcuttemplate")).toBe(false);
    expect(hasTrackedHashtag("capcut without hash")).toBe(false);
    expect(hasTrackedHashtag(undefined)).toBe(false);
  });
});

describe("selectRecentVnTrends", () => {
  it("keeps fresh VN videos, dedupes and sorts by views per hour", () => {
    const videos = [
      video({ video_id: "low", play_count: 200 }),
      video({ video_id: "high", play_count: 5_000 }),
      // Fewer views but posted 2 hours ago: grows fastest.
      video({ video_id: "duplicate", play_count: 4_000, create_time: NOW - 2 * 3600 }),
      video({ video_id: "high", play_count: 5_000 }),
      video({ video_id: "old", create_time: NOW - 10 * DAY }),
      video({ video_id: "foreign", region: "US" }),
    ];

    const trends = selectRecentVnTrends(videos, NOW, { limit: 8 });

    expect(trends.map((trend) => trend.url)).toEqual([
      "https://www.tiktok.com/@creator/video/duplicate",
      "https://www.tiktok.com/@creator/video/high",
      "https://www.tiktok.com/@creator/video/low",
    ]);
  });

  it("applies the date window and limit", () => {
    const videos = [video({ video_id: "new" }), video({ video_id: "older", create_time: NOW - 10 * DAY })];

    expect(selectRecentVnTrends(videos, NOW, { limit: 8 })).toHaveLength(1);
    expect(selectRecentVnTrends(videos, NOW, { days: 30, limit: 8 })).toHaveLength(2);
    expect(selectRecentVnTrends(videos, NOW, { limit: 1 })).toHaveLength(1);
  });
});
