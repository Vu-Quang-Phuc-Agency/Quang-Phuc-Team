import type { RawTrend } from "./types";

/** The default hashtags the team follows (docs/01-scope.md §14); admin can manage them in /admin/trends. */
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
  music_info?: {
    id?: string | number;
    title?: string;
    author?: string;
    cover?: string;
    original?: boolean;
  };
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
const GENERIC_SOUND_RE = /^(?:original sound|nhạc nền|âm thanh gốc|sonido original|son original)(?:\s*[-–—].*)?$/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when caption contains at least one exact hashtag from `tags` (case-insensitive). */
export function hasAnyHashtag(title: string | undefined, tags: readonly string[]): boolean {
  const text = title ?? "";
  if (!text || tags.length === 0) return false;
  return tags.some((tag) => {
    const cleaned = tag.trim().replace(/^#+/, "");
    if (!cleaned) return false;
    return new RegExp(`#${escapeRegex(cleaned)}(?![\\p{L}\\p{N}_])`, "iu").test(text);
  });
}

/** A scanned video must carry at least one of the default hashtags (backwards-compatible helper). */
export function hasTrackedHashtag(title: string | undefined): boolean {
  return hasAnyHashtag(title, TRACKED_HASHTAGS);
}

function toViewCount(value: number | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : null;
}

function isRecent(createTime: number | undefined, nowSeconds: number, days: number): boolean {
  if (typeof createTime !== "number" || !Number.isFinite(createTime) || createTime <= 0) return false;
  return nowSeconds - createTime <= days * SECONDS_PER_DAY;
}

function readMusicId(video: TikwmChallengeVideo): string | null {
  const raw = video.music_info?.id;
  if (raw === undefined || raw === null) return null;
  const id = String(raw).trim();
  return /^\d{5,30}$/.test(id) ? id : null;
}

export function challengeVideoToRawTrend(
  video: TikwmChallengeVideo,
  options?: { tags?: readonly string[]; watchlistAuthors?: ReadonlySet<string> },
): RawTrend | null {
  if (video.region?.toUpperCase() !== VN_REGION) return null;

  const videoId = video.video_id === undefined || video.video_id === null ? "" : String(video.video_id).trim();
  const author = video.author?.unique_id?.trim() ?? "";
  const caption = video.title?.trim() ?? "";
  if (!videoId || !author) return null;

  const isWatchlist = Boolean(options?.watchlistAuthors?.has(author.toLowerCase()));
  const tags = options?.tags ?? TRACKED_HASHTAGS;
  if (!isWatchlist && !hasAnyHashtag(caption, tags)) return null;

  const musicId = readMusicId(video);
  const trend: RawTrend = {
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
  if (musicId) trend.musicId = musicId;
  if (isWatchlist) trend.priority = true;
  return trend;
}

/** Views per hour since posting: a fresh video growing fast beats an older one with more views. */
export function viewsPerHour(trend: RawTrend, nowSeconds: number): number {
  if (!trend.postedAt || trend.viewCount === null) return 0;
  const hours = Math.max(1, (nowSeconds - trend.postedAt.getTime() / 1000) / 3600);
  return trend.viewCount / hours;
}

/** Keep only fresh VN videos matching tags/watchlist & view floor, dedupe by URL, fastest growing first. */
export function selectRecentVnTrends(
  videos: TikwmChallengeVideo[],
  nowSeconds: number,
  options: {
    days?: number;
    limit: number;
    minViews?: number;
    tags?: readonly string[];
    watchlistAuthors?: readonly string[];
  },
): RawTrend[] {
  const days = options.days ?? RECENT_DAYS;
  const minViews = options.minViews ?? 0;
  const watchlistSet =
    options.watchlistAuthors && options.watchlistAuthors.length > 0
      ? new Set(options.watchlistAuthors.map((a) => a.trim().replace(/^@/, "").toLowerCase()).filter(Boolean))
      : undefined;
  const seen = new Set<string>();
  const trends: RawTrend[] = [];

  for (const video of videos) {
    if (!isRecent(video.create_time, nowSeconds, days)) continue;
    const trend = challengeVideoToRawTrend(video, { tags: options.tags, watchlistAuthors: watchlistSet });
    if (!trend || seen.has(trend.url)) continue;
    if (!trend.priority && minViews > 0 && (trend.viewCount ?? 0) < minViews) continue;
    seen.add(trend.url);
    trends.push(trend);
  }

  return trends
    .sort((left, right) => {
      const priorityDiff = Number(Boolean(right.priority)) - Number(Boolean(left.priority));
      if (priorityDiff !== 0) return priorityDiff;
      return viewsPerHour(right, nowSeconds) - viewsPerHour(left, nowSeconds);
    })
    .slice(0, options.limit);
}

type SoundGroup = {
  musicId: string;
  title: string;
  author: string;
  coverUrl: string | null;
  videoIds: Set<string>;
  authors: Set<string>;
  totalViews: number;
  totalViewsPerHour: number;
  topVideo: {
    videoId: string;
    author: string;
    coverUrl: string | null;
    viewsPerHour: number;
    postedAt: Date | null;
  };
};

/**
 * Groups fresh VN videos by shared TikTok sound (`music_info.id`) to detect rising Sound Trends.
 * Generic "original sound" entries require at least 2 distinct creators so solo voiceovers are excluded.
 */
export function extractTrendingSounds(
  videos: TikwmChallengeVideo[],
  nowSeconds: number,
  options?: { days?: number; minVideos?: number; limit?: number },
): RawTrend[] {
  const days = options?.days ?? RECENT_DAYS;
  const minVideos = options?.minVideos ?? 2;
  const limit = options?.limit ?? 5;
  const groups = new Map<string, SoundGroup>();

  for (const video of videos) {
    if (video.region?.toUpperCase() !== VN_REGION) continue;
    if (!isRecent(video.create_time, nowSeconds, days)) continue;

    const videoId = video.video_id === undefined || video.video_id === null ? "" : String(video.video_id).trim();
    const videoAuthor = video.author?.unique_id?.trim() ?? "";
    const musicId = readMusicId(video);
    const musicTitle = video.music_info?.title?.trim() ?? "";
    if (!videoId || !videoAuthor || !musicId || !musicTitle) continue;

    const views = toViewCount(video.play_count) ?? 0;
    const postedAt = typeof video.create_time === "number" ? new Date(video.create_time * 1000) : null;
    const hours = postedAt ? Math.max(1, (nowSeconds - postedAt.getTime() / 1000) / 3600) : 24;
    const velocity = views / hours;
    const videoCover = video.cover?.trim() || video.origin_cover?.trim() || null;

    const existing = groups.get(musicId);
    if (!existing) {
      groups.set(musicId, {
        musicId,
        title: musicTitle,
        author: video.music_info?.author?.trim() || videoAuthor,
        coverUrl: video.music_info?.cover?.trim() || videoCover,
        videoIds: new Set([videoId]),
        authors: new Set([videoAuthor.toLowerCase()]),
        totalViews: views,
        totalViewsPerHour: velocity,
        topVideo: { videoId, author: videoAuthor, coverUrl: videoCover, viewsPerHour: velocity, postedAt },
      });
      continue;
    }

    if (existing.videoIds.has(videoId)) continue;
    existing.videoIds.add(videoId);
    existing.authors.add(videoAuthor.toLowerCase());
    existing.totalViews += views;
    existing.totalViewsPerHour += velocity;
    if (!existing.coverUrl && videoCover) existing.coverUrl = videoCover;
    if (velocity > existing.topVideo.viewsPerHour) {
      existing.topVideo = { videoId, author: videoAuthor, coverUrl: videoCover, viewsPerHour: velocity, postedAt };
    }
  }

  const ranked = [...groups.values()]
    .filter((group) => {
      if (group.videoIds.size < minVideos) return false;
      if (GENERIC_SOUND_RE.test(group.title) && group.authors.size < 2) return false;
      return true;
    })
    .sort((left, right) => {
      const scoreLeft = left.videoIds.size * 10_000 + left.totalViewsPerHour;
      const scoreRight = right.videoIds.size * 10_000 + right.totalViewsPerHour;
      return scoreRight - scoreLeft;
    })
    .slice(0, limit);

  return ranked.map((group) => ({
    type: "sound",
    // Keep a real TikTok video URL so members can open or download the MP3 on /download,
    // while `?sound=<musicId>` avoids colliding with the video row and lets upsertTrends dedupe by sound.
    url: `https://www.tiktok.com/@${group.topVideo.author}/video/${group.topVideo.videoId}?sound=${group.musicId}`,
    title: group.title.slice(0, 200),
    author: group.author.slice(0, 100),
    coverUrl: group.coverUrl || group.topVideo.coverUrl,
    soundName: group.title.slice(0, 200),
    viewCount: group.totalViews,
    useCount: group.videoIds.size,
    postedAt: group.topVideo.postedAt,
    videoUrl: null,
    musicId: group.musicId,
    note: `Xuất hiện ở ${group.videoIds.size} video VN mới`,
  }));
}
