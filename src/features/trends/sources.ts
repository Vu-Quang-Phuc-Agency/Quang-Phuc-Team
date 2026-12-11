import "server-only";
import { selectRecentVnTrends, type TikwmChallengePage, type TikwmChallengeVideo } from "./tiktok-challenge";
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
const MIN_REQUEST_INTERVAL_MS = 1_100;
const RATE_LIMIT_RETRY_MS = 1_500;

type ChallengePage = {
  videos: TikwmChallengeVideo[];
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

  return { videos: payload.data.videos ?? [] };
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
  const page = await getChallengePage(challengeId, "0");
  return page.videos;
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
 * VN-only Pioneer Template sources. Each challenge is a campaign hashtag on TikTok;
 * every item must also carry all required hashtags (see tiktok-challenge.ts), be from VN,
 * and be uploaded in the last 30 days.
 */
export const TREND_SOURCES: TrendSource[] = [
  tiktokVnSource("tiktok-vn-pioneer-template", ["7481262787990126614"]),
  tiktokVnSource("tiktok-vn-capcut-pioneer", ["7356025154310733831"]),
  tiktokVnSource("tiktok-vn-capcut-vietnam", ["1678229765660673"]),
  tiktokVnSource("tiktok-vn-capcut", ["1663935709411330"]),
];
