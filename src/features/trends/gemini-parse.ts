import { z } from "zod";

/**
 * Pure helpers for the Gemini trend source (docs/04-architecture.md §3.1.2): the question we ask,
 * reading the JSON block out of the answer, and turning a name into a stable link. No network here,
 * so it can be unit tested.
 */

export const GEMINI_MAX_TRENDS = 15;

/** The hashtags the team follows; also scanned directly on TikTok (sources.ts). */
export const TRACKED_HASHTAGS = [
  "nhachaymoingay",
  "capcutmaster",
  "capcut",
  "capcutpioneer",
  "pioneertemplate",
] as const;

export type GeminiTrendKind = "edit" | "sound" | "hashtag";

const httpsUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  });

/** Keeps the valid entries of a list and drops the rest, instead of failing the whole item. */
function lenientList<T extends z.ZodType>(item: T, max: number) {
  return z
    .array(z.unknown())
    .catch([])
    .default([])
    .transform((values) =>
      values
        .map((value) => item.safeParse(value))
        .filter((result) => result.success)
        .map((result) => result.data as z.output<T>)
        .slice(0, max),
    );
}

export const geminiTrendSchema = z.object({
  kind: z.enum(["edit", "sound", "hashtag"]),
  name: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .transform((value) => value.slice(0, 120)),
  description: z
    .string()
    .trim()
    .max(2000)
    .catch("")
    .default("")
    .transform((value) => value.slice(0, 500)),
  hashtags: lenientList(z.string().trim().min(2).max(80), 10),
  videoUrls: lenientList(httpsUrl, 5),
  sourceUrls: lenientList(httpsUrl, 5),
});
export type GeminiTrend = z.output<typeof geminiTrendSchema>;

/** Today's date in Vietnam, for the question. */
function vietnamDate(now: Date): string {
  return new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "long" }).format(now);
}

export function buildGeminiPrompt(now: Date): string {
  const tags = TRACKED_HASHTAGS.map((tag) => `#${tag}`).join(" ");
  return [
    `Hôm nay là ${vietnamDate(now)}. Bạn là trợ lý theo dõi xu hướng TikTok cho một team edit video CapCut ở Việt Nam.`,
    "Hãy tìm trên Google các xu hướng TikTok đang lên ở VIỆT NAM trong 7 ngày gần nhất, gồm 3 loại:",
    '- "edit": kiểu edit/mẫu CapCut đang viral (ví dụ hiệu ứng, chuyển cảnh, mẫu lyric, beat).',
    '- "sound": bài nhạc hoặc âm thanh đang được nhiều video Việt Nam dùng.',
    '- "hashtag": hashtag đang lên ở Việt Nam.',
    `Ưu tiên những gì liên quan tới các hashtag: ${tags}.`,
    `Trả về tối đa ${GEMINI_MAX_TRENDS} mục, nóng nhất trước. Chỉ ghi những gì bạn tìm thấy nguồn, không bịa.`,
    "videoUrls chỉ ghi link video TikTok thật dạng https://www.tiktok.com/@tentaikhoan/video/<số>; không chắc thì để mảng rỗng.",
    "Trả lời DUY NHẤT một khối JSON đúng khuôn sau, không viết gì thêm:",
    '{"trends":[{"kind":"edit|sound|hashtag","name":"tên ngắn","description":"1-2 câu tiếng Việt: trend là gì, làm thế nào","hashtags":["#..."],"videoUrls":["https://www.tiktok.com/@.../video/..."],"sourceUrls":["https://..."]}]}',
  ].join("\n");
}

/** Takes the first JSON object out of a model answer (it may wrap it in ``` fences or add text). */
export function extractJsonObject(text: string): unknown {
  const unfenced = text.replace(/```(?:json)?/gi, "");
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(unfenced.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Valid trends from a Gemini answer; broken entries are dropped, duplicates (same kind + name) merged away. */
export function parseGeminiTrends(text: string): GeminiTrend[] {
  const json = extractJsonObject(text);
  const list = json && typeof json === "object" && "trends" in json ? (json as { trends: unknown }).trends : null;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const trends: GeminiTrend[] = [];
  for (const entry of list) {
    const parsed = geminiTrendSchema.safeParse(entry);
    if (!parsed.success) continue;
    const key = `${parsed.data.kind}:${trendKey(parsed.data.name)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    trends.push(parsed.data);
    if (trends.length >= GEMINI_MAX_TRENDS) break;
  }
  return trends;
}

/** Lower-case, no accents, single spaces: "Nhạc Hay  Mỗi Ngày" and "nhac hay moi ngay" are the same trend. */
export function trendKey(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
}

/** A hashtag name without "#" and spaces, or null when nothing usable is left. */
export function hashtagSlug(name: string): string | null {
  const slug = trendKey(name)
    .replace(/^#+/, "")
    .replace(/[^\p{L}\p{N}_]/gu, "");
  return slug.length >= 2 ? slug : null;
}

/**
 * The stable link that identifies a Gemini trend (unique `url`), so scanning again updates instead of
 * adding a duplicate: the hashtag page for hashtags, a TikTok video search for edits and sounds.
 */
export function geminiTrendUrl(trend: Pick<GeminiTrend, "kind" | "name">): string {
  if (trend.kind === "hashtag") {
    const slug = hashtagSlug(trend.name);
    if (slug) return `https://www.tiktok.com/tag/${encodeURIComponent(slug)}`;
  }
  return `https://www.tiktok.com/search/video?q=${encodeURIComponent(trendKey(trend.name))}`;
}

/** A canonical TikTok video link (https://www.tiktok.com/@user/video/<id>), or null for anything else. */
export function tiktokVideoUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || !(host === "tiktok.com" || host.endsWith(".tiktok.com"))) return null;
  const match = url.pathname.match(/^\/@([A-Za-z0-9._]{2,24})\/video\/(\d{8,25})\/?$/);
  return match ? `https://www.tiktok.com/@${match[1]}/video/${match[2]}` : null;
}
