import "server-only";
import {
  DEFAULT_TIKTOK_TREND_CONFIG,
  normalizeHashtag,
  type TikTokHashtagEntry,
  type TikTokTrendConfig,
} from "@/lib/tiktok-trend-config";
import { selectRecentVnTrends, type TikwmChallengePage, type TikwmChallengeVideo } from "./tiktok-challenge";
import type { RawTrend, TrendSource } from "./types";

export type { RawTrend, TrendSource } from "./types";

const TIKWM_CHALLENGE_POSTS = "https://www.tikwm.com/api/challenge/posts";
const TIKWM_CHALLENGE_INFO = "https://www.tikwm.com/api/challenge/info";
const TIKWM_CHALLENGE_SEARCH = "https://www.tikwm.com/api/challenge/search";
const TIKWM_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "application/json",
  Referer: "https://www.tikwm.com/",
};
const TIMEOUT_MS = 15_000;
/** Most of a hashtag feed is from other countries, so read a second page for more VN videos. */
const PAGES_PER_SOURCE = 2;
const MIN_REQUEST_INTERVAL_MS = 1_100;
const RATE_LIMIT_RETRY_MS = 1_500;

type ChallengePage = {
  videos: TikwmChallengeVideo[];
  cursor: string | null;
};

// TikWM free tier allows one request per second, across all sources.
let requestQueue: Promise<void> = Promise.resolve();
let lastRequestAt = 0;

function scheduleTikwmRequest<T>(task: () => Promise<T>): Promise<T> {
  const result = requestQueue.then(async () => {
    const wait = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      return await task();
    } finally {
      lastRequestAt = Date.now();
    }
  });
  requestQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function fetchTikwmJson<T>(url: string): Promise<T> {
  const call = async () => {
    const response = await fetch(url, {
      headers: TIKWM_HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`TikWM trả về HTTP ${response.status}`);
    return (await response.json()) as T;
  };

  return scheduleTikwmRequest(async () => {
    const payload = await call();
    const record = payload as { code?: number; msg?: string };
    if (record.code !== 0 && record.msg?.toLowerCase().includes("limit")) {
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_RETRY_MS));
      return call();
    }
    return payload;
  });
}

/** Resolves a TikTok hashtag name (without `#`) into its TikWM challenge ID. */
export async function resolveTikTokChallengeId(rawTag: string): Promise<string | null> {
  const tag = normalizeHashtag(rawTag);
  if (!tag) return null;

  try {
    const info = await fetchTikwmJson<{ code?: number; data?: { id?: string | number } }>(
      `${TIKWM_CHALLENGE_INFO}?${new URLSearchParams({ challenge_name: tag }).toString()}`,
    );
    const id = info.code === 0 && info.data?.id ? String(info.data.id).trim() : "";
    if (/^\d{5,30}$/.test(id)) return id;
  } catch {
    // Fall through to challenge/search.
  }

  try {
    const search = await fetchTikwmJson<{
      code?: number;
      data?: { challenge_list?: Array<{ id?: string | number; cha_name?: string }> };
    }>(`${TIKWM_CHALLENGE_SEARCH}?${new URLSearchParams({ keywords: tag, count: "5" }).toString()}`);
    const list = search.code === 0 ? (search.data?.challenge_list ?? []) : [];
    const exact = list.find((item) => item.cha_name?.trim().toLowerCase() === tag);
    const candidate = exact ?? list[0];
    const id = candidate?.id ? String(candidate.id).trim() : "";
    return /^\d{5,30}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

async function requestChallengePage(challengeId: string, cursor: string): Promise<ChallengePage> {
  const params = new URLSearchParams({
    challenge_id: challengeId,
    count: "30",
    cursor,
  });
  const payload = await fetchTikwmJson<TikwmChallengePage>(`${TIKWM_CHALLENGE_POSTS}?${params.toString()}`);
  if (payload.code !== 0 || !payload.data) throw new Error(payload.msg || "TikWM không trả về dữ liệu");

  const next = payload.data.cursor;
  const hasMore = payload.data.hasMore === true && next !== undefined && next !== null && String(next) !== cursor;
  return { videos: payload.data.videos ?? [], cursor: hasMore ? String(next) : null };
}

export async function fetchChallengeVideos(challengeId: string): Promise<TikwmChallengeVideo[]> {
  const videos: TikwmChallengeVideo[] = [];
  let cursor: string | null = "0";
  for (let page = 0; page < PAGES_PER_SOURCE && cursor !== null; page += 1) {
    const result: ChallengePage = await requestChallengePage(challengeId, cursor);
    videos.push(...result.videos);
    cursor = result.cursor;
  }
  return videos;
}

export function hashtagSourceName(tag: string): string {
  return `tiktok-vn-${tag}`;
}

export const SOUND_TREND_SOURCE = "tiktok-vn-sounds";

export type HashtagFetchResult = {
  sourceName: string;
  entry: TikTokHashtagEntry;
  resolvedChallengeId: string | null;
  rawVideos: TikwmChallengeVideo[];
  trends: RawTrend[];
  error: Error | null;
};

/**
 * Fetches videos for one configured hashtag, resolving its `challengeId` if missing,
 * and filters them with the active team config.
 */
export async function fetchConfiguredHashtag(
  entry: TikTokHashtagEntry,
  config: TikTokTrendConfig,
  allEnabledTags: readonly string[],
  nowSeconds: number,
): Promise<HashtagFetchResult> {
  const sourceName = hashtagSourceName(entry.tag);
  try {
    const challengeId = entry.challengeId || (await resolveTikTokChallengeId(entry.tag));
    if (!challengeId) {
      return {
        sourceName,
        entry,
        resolvedChallengeId: null,
        rawVideos: [],
        trends: [],
        error: new Error(`Không tìm thấy hashtag #${entry.tag} trên TikTok`),
      };
    }
    const rawVideos = await fetchChallengeVideos(challengeId);
    const trends = selectRecentVnTrends(rawVideos, nowSeconds, {
      days: config.maxAgeDays,
      limit: config.itemsPerSource,
      minViews: config.minViews,
      tags: allEnabledTags,
      watchlistAuthors: config.watchlistAuthors,
    });
    return { sourceName, entry, resolvedChallengeId: challengeId, rawVideos, trends, error: null };
  } catch (error) {
    return {
      sourceName,
      entry,
      resolvedChallengeId: entry.challengeId,
      rawVideos: [],
      trends: [],
      error: error instanceof Error ? error : new Error("TikWM không phản hồi"),
    };
  }
}

/** Default source list exposed for status fallback and tests. */
export const TREND_SOURCES: TrendSource[] = DEFAULT_TIKTOK_TREND_CONFIG.hashtags.map((entry) => ({
  name: hashtagSourceName(entry.tag),
  fetch: async () => {
    const res = await fetchConfiguredHashtag(
      entry,
      DEFAULT_TIKTOK_TREND_CONFIG,
      DEFAULT_TIKTOK_TREND_CONFIG.hashtags.map((h) => h.tag),
      Date.now() / 1000,
    );
    if (res.error) throw res.error;
    return res.trends;
  },
}));
