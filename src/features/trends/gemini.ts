import "server-only";
import { z } from "zod";
import { env } from "@/lib/env";
import { fetchOembed, type OembedInfo } from "./oembed";
import {
  buildGeminiPrompt,
  geminiTrendUrl,
  hashtagSlug,
  parseGeminiTrends,
  tiktokVideoUrl,
  type GeminiTrend,
} from "./gemini-parse";
import { GEMINI_SOURCE } from "./schemas";
import type { RawTrend, TrendSource } from "./types";

/** Gemini + Google Search trend source (docs/04-architecture.md §3.1.2). Plain fetch, no SDK. */

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_TIMEOUT_MS = 120_000;
const VERIFY_CONCURRENCY = 4;
const VIDEOS_TRIED_PER_TREND = 3;

const answerSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().nullish() })).nullish() }).nullish(),
        groundingMetadata: z
          .object({
            groundingChunks: z.array(z.object({ web: z.object({ uri: z.string().nullish() }).nullish() })).nullish(),
          })
          .nullish(),
      }),
    )
    .nullish(),
});

/** Asks Gemini (with Google Search) and returns its text answer plus the pages it searched. */
async function askGemini(prompt: string): Promise<{ text: string; searched: string[] }> {
  const key = env.GEMINI_API_KEY;
  if (!key) throw new Error("Chưa cấu hình Gemini (thiếu GEMINI_API_KEY).");

  let response: Response;
  try {
    response = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.4 },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Không kết nối được Gemini. Hãy thử lại sau.");
  }
  if (response.status === 429) throw new Error("Gemini đã hết lượt miễn phí, hãy thử lại sau.");
  if (response.status === 400 || response.status === 403)
    throw new Error(`Gemini từ chối yêu cầu (HTTP ${response.status}). Kiểm tra lại GEMINI_API_KEY / GEMINI_MODEL.`);
  if (!response.ok) throw new Error(`Gemini trả về lỗi HTTP ${response.status}.`);

  const parsed = answerSchema.safeParse(await response.json().catch(() => null));
  const candidate = parsed.success ? parsed.data.candidates?.[0] : undefined;
  const text = (candidate?.content?.parts ?? []).map((part) => part.text ?? "").join("");
  if (!text.trim()) throw new Error("Gemini không trả lời nội dung nào.");
  const searched = (candidate?.groundingMetadata?.groundingChunks ?? [])
    .map((chunk) => chunk.web?.uri ?? "")
    .filter((uri) => uri.startsWith("https://"));
  return { text, searched };
}

/** The first suggested link that TikTok confirms is a real video, with its oEmbed details. */
async function firstRealVideo(urls: string[]): Promise<{ url: string; info: OembedInfo } | null> {
  const candidates = [...new Set(urls.map(tiktokVideoUrl).filter((url): url is string => url !== null))];
  for (const url of candidates.slice(0, VIDEOS_TRIED_PER_TREND)) {
    try {
      return { url, info: await fetchOembed(url) };
    } catch {
      // Not a real or public video: try the next one.
    }
  }
  return null;
}

/** Runs `task` over `items` with at most `limit` running at once, keeping the order. */
async function mapLimited<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const TYPE_OF: Record<GeminiTrend["kind"], RawTrend["type"]> = {
  edit: "capcut_edit",
  sound: "sound",
  hashtag: "hashtag",
};

function titleOf(trend: GeminiTrend): string {
  if (trend.kind !== "hashtag") return trend.name;
  const slug = hashtagSlug(trend.name);
  return slug ? `#${slug}` : trend.name;
}

/** Turns one Gemini suggestion into a trend; the sample video is kept only if TikTok confirms it. */
async function toRawTrend(trend: GeminiTrend, searched: string[]): Promise<RawTrend> {
  const video = await firstRealVideo(trend.videoUrls);
  return {
    type: TYPE_OF[trend.kind],
    url: geminiTrendUrl(trend),
    title: titleOf(trend),
    author: video?.info.author ?? "",
    coverUrl: video?.info.thumbnail ?? null,
    soundName: trend.kind === "sound" ? trend.name : null,
    viewCount: null,
    useCount: null,
    description: trend.description,
    sourceUrl: trend.sourceUrls[0] ?? searched[0] ?? null,
    videoUrl: video?.url ?? null,
  };
}

export async function fetchGeminiTrends(now: Date = new Date()): Promise<RawTrend[]> {
  const { text, searched } = await askGemini(buildGeminiPrompt(now));
  const trends = parseGeminiTrends(text);
  if (trends.length === 0) throw new Error("Gemini không trả về trend nào đúng khuôn.");
  return mapLimited(trends, VERIFY_CONCURRENCY, (trend) => toRawTrend(trend, searched));
}

export const geminiSource: TrendSource = { name: GEMINI_SOURCE, fetch: () => fetchGeminiTrends() };
