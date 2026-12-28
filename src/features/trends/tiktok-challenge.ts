import type { RawTrend } from "./types";

/** The hashtags the team follows (docs/01-scope.md §14); each is scanned in sources.ts. */
export const TRACKED_HASHTAGS = [
  "nhachaymoingay",
  "capcutmaster",
  "capcut",
  "capcutpioneer",
  "pioneertemplate",
] as const;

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
const RECENT_DAYS = 7;
const SECONDS_PER_DAY = 86_400;

/** A scanned video must carry at least one of the hashtags the team follows (docs/01-scope.md §14). */
export function hasTrackedHashtag(title: string | undefined): boolean {
  const text = title ?? "";
  // Exact tag: `#capcutpioneer` does not count as `#capcut` (it counts as itself).
  return TRACKED_HASHTAGS.some((tag) => new RegExp(`#${tag}(?![\\p{L}\\p{N}_])`, "iu").test(text));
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
  if (!videoId || !author || !hasTrackedHashtag(caption)) return null;

  return {
    type: "capcut_edit",
    url: `https://www.tiktok.com/@${author}/video/${videoId}`,
    title: caption || video.music_info?.title?.trim() || "Trend CapCut",
    author,
    coverUrl: video.cover?.trim() || video.origin_cover?.trim() || null,
    soundName: video.music_info?.title?.trim() || null,
    viewCount: toViewCount(video.play_count),
    useCount: null,
    postedAt: typeof video.create_time === "number" ? new Date(video.create_time * 1000) : null,
    videoUrl: `https://www.tiktok.com/@${author}/video/${videoId}`,
  };
}

/** Views per hour since posting: a fresh video growing fast beats an older one with more views. */
export function viewsPerHour(trend: RawTrend, nowSeconds: number): number {
  if (!trend.postedAt || trend.viewCount === null) return 0;
  const hours = Math.max(1, (nowSeconds - trend.postedAt.getTime() / 1000) / 3600);
  return trend.viewCount / hours;
}

/** Keep only fresh VN videos, dedupe by URL, then show the fastest growing first. */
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

  return trends
    .sort((left, right) => viewsPerHour(right, nowSeconds) - viewsPerHour(left, nowSeconds))
    .slice(0, options.limit);
}
