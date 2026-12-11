import type { RawTrend } from "./types";

export type TikwmChallengeVideo = {
  region?: string;
  video_id?: string | number;
  title?: string;
  create_time?: number;
  play_count?: number;
  cover?: string;
  origin_cover?: string;
  author?: { unique_id?: string; nickname?: string };
  music_info?: { title?: string };
};

export type TikwmChallengePage = {
  code?: number;
  msg?: string;
  data?: {
    videos?: TikwmChallengeVideo[];
    cursor?: string | number;
    hasMore?: boolean;
  };
};

const VN_REGION = "VN";
const RECENT_DAYS = 30;
const SECONDS_PER_DAY = 86_400;

/** A scanned video must carry the full Pioneer Template campaign tag set. */
export const REQUIRED_TREND_HASHTAGS = ["#pioneertemplate", "#capcut", "#capcutpioneer"] as const;

/** Case-insensitive exact hashtag match: `#capcutpioneer` must not satisfy `#capcut`. */
export function hasRequiredTrendHashtags(title: string | undefined): boolean {
  const text = title ?? "";
  return REQUIRED_TREND_HASHTAGS.every((tag) => new RegExp(`${tag}(?![\\p{L}\\p{N}_])`, "iu").test(text));
}

function toViewCount(value: number | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : null;
}

function isRecent(createTime: number | undefined, nowSeconds: number, days: number): boolean {
  if (typeof createTime !== "number" || !Number.isFinite(createTime) || createTime <= 0) return false;
  return nowSeconds - createTime <= days * SECONDS_PER_DAY;
}

export function challengeVideoToRawTrend(video: TikwmChallengeVideo): RawTrend | null {
  if (video.region?.toUpperCase() !== VN_REGION) return null;

  const videoId = video.video_id === undefined || video.video_id === null ? "" : String(video.video_id).trim();
  const author = video.author?.unique_id?.trim() ?? "";
  const caption = video.title?.trim() ?? "";
  if (!videoId || !author || !hasRequiredTrendHashtags(caption)) return null;

  return {
    type: "capcut_edit",
    url: `https://www.tiktok.com/@${author}/video/${videoId}`,
    title: caption || video.music_info?.title?.trim() || "Trend CapCut",
    author,
    coverUrl: video.cover?.trim() || video.origin_cover?.trim() || null,
    soundName: video.music_info?.title?.trim() || null,
    viewCount: toViewCount(video.play_count),
    useCount: null,
  };
}

/** Keep only fresh VN videos, dedupe by URL, then show the most viewed first. */
export function selectRecentVnTrends(
  videos: TikwmChallengeVideo[],
  nowSeconds: number,
  options: { days?: number; limit: number },
): RawTrend[] {
  const days = options.days ?? RECENT_DAYS;
  const seen = new Set<string>();
  const trends: RawTrend[] = [];

  for (const video of videos) {
    if (!isRecent(video.create_time, nowSeconds, days)) continue;
    const trend = challengeVideoToRawTrend(video);
    if (!trend || seen.has(trend.url)) continue;
    seen.add(trend.url);
    trends.push(trend);
  }

  return trends.sort((left, right) => (right.viewCount ?? 0) - (left.viewCount ?? 0)).slice(0, options.limit);
}
