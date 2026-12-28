import "server-only";
import { selectRecentVnTrends, type TikwmChallengePage, type TikwmChallengeVideo } from "./tiktok-challenge";
import { geminiSource } from "./gemini";
import type { RawTrend, TrendSource } from "./types";

export type { RawTrend, TrendSource } from "./types";

const TIKWM_CHALLENGE_POSTS = "https://www.tikwm.com/api/challenge/posts";
const TIKWM_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "application/json",
  Referer: "https://www.tikwm.com/",
};
const TIMEOUT_MS = 15_000;
const ITEMS_PER_SOURCE = 8;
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

async function requestChallengePage(challengeId: string, cursor: string): Promise<ChallengePage> {
  const params = new URLSearchParams({
    challenge_id: challengeId,
    count: "30",
    cursor,
  });
  const response = await fetch(`${TIKWM_CHALLENGE_POSTS}?${params.toString()}`, {
    headers: TIKWM_HEADERS,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`TikWM trả về HTTP ${response.status}`);

  const payload = (await response.json()) as TikwmChallengePage;
  if (payload.code !== 0 || !payload.data) throw new Error(payload.msg || "TikWM không trả về dữ liệu");

  const next = payload.data.cursor;
  const hasMore = payload.data.hasMore === true && next !== undefined && next !== null && String(next) !== cursor;
  return { videos: payload.data.videos ?? [], cursor: hasMore ? String(next) : null };
}

async function getChallengePage(challengeId: string, cursor: string): Promise<ChallengePage> {
  return scheduleTikwmRequest(async () => {
    try {
      return await requestChallengePage(challengeId, cursor);
    } catch (error) {
      if (!(error instanceof Error) || !error.message.toLowerCase().includes("limit")) throw error;
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_RETRY_MS));
      return requestChallengePage(challengeId, cursor);
    }
  });
}

async function fetchChallengeVideos(challengeId: string): Promise<TikwmChallengeVideo[]> {
  const videos: TikwmChallengeVideo[] = [];
  let cursor: string | null = "0";
  for (let page = 0; page < PAGES_PER_SOURCE && cursor !== null; page += 1) {
    const result: ChallengePage = await getChallengePage(challengeId, cursor);
    videos.push(...result.videos);
    cursor = result.cursor;
  }
  return videos;
}

async function fetchTikTokVnTrends(challengeIds: string[]): Promise<RawTrend[]> {
  const pages = await Promise.allSettled(challengeIds.map(fetchChallengeVideos));
  const videos: TikwmChallengeVideo[] = [];
  let lastError: unknown = null;
  let succeeded = 0;

  for (const page of pages) {
    if (page.status === "rejected") {
      lastError = page.reason;
      continue;
    }
    succeeded += 1;
    videos.push(...page.value);
  }

  if (succeeded === 0 && lastError) throw lastError instanceof Error ? lastError : new Error("TikWM không phản hồi");
  return selectRecentVnTrends(videos, Date.now() / 1000, { limit: ITEMS_PER_SOURCE });
}

function tiktokVnSource(name: string, challengeIds: string[]): TrendSource {
  return { name, fetch: () => fetchTikTokVnTrends(challengeIds) };
}

/**
 * Automatic sources run by "Quét TikTok" (docs/01-scope.md §14): Gemini with Google Search, then one
 * TikWM source per followed hashtag. TikWM keeps only VN videos from the last 7 days that carry at least
 * one followed hashtag (see tiktok-challenge.ts). Challenge ids were read from tiktok.com/tag/<name>.
 */
export const TREND_SOURCES: TrendSource[] = [
  geminiSource,
  tiktokVnSource("tiktok-vn-nhachaymoingay", ["1664402571548674"]),
  tiktokVnSource("tiktok-vn-capcutmaster", ["1680450777410562"]),
  tiktokVnSource("tiktok-vn-capcut", ["1663935709411330"]),
  tiktokVnSource("tiktok-vn-capcut-pioneer", ["7356025154310733831"]),
  tiktokVnSource("tiktok-vn-pioneer-template", ["7481262787990126614"]),
];
