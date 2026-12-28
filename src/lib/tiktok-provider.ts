import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { isAllowedMediaUrl, normalizeTikTokUrl } from "@/lib/tiktok-link";

/** What a resolver tells us about one TikTok post. Media URLs are remote and never shown to the browser. */
export type MediaInfo = {
  title: string;
  author: string;
  cover: string | null;
  durationSec: number | null;
  video: string | null; // watermark-free MP4 only; never a watermarked fallback
  audio: string | null;
  images: string[];
  /** Session cookies (e.g. tt_chain_token / ttwid) required by TikTok CDN when resolved directly. */
  mediaCookie?: string;
  /** Referer header expected when fetching the resolved media URLs. */
  mediaReferer?: string;
};

/** 🔒 Provider interface. Swapping free → paid means adding a class here and changing TIKTOK_PROVIDER. */
export interface TikTokProvider {
  readonly name: string;
  resolve(url: string): Promise<MediaInfo>;
}

const TIKWM_ENDPOINT = "https://www.tikwm.com/api/";
const REQUEST_TIMEOUT_MS = 20_000;
const DIRECT_TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 5;

const DIRECT_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
};

const UNIVERSAL_DATA_SCRIPT = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i;

const tikwmSchema = z.object({
  code: z.number(),
  msg: z.string().nullish(),
  data: z
    .object({
      title: z.string().nullish(),
      cover: z.string().nullish(),
      duration: z.number().nullish(),
      play: z.string().nullish(),
      music: z.string().nullish(),
      images: z.array(z.string()).nullish(),
      author: z.object({ nickname: z.string().nullish(), unique_id: z.string().nullish() }).nullish(),
    })
    .nullish(),
});

const directBitrateSchema = z.object({
  Bitrate: z.number().nullish(),
  CodecType: z.string().nullish(),
  PlayAddr: z
    .object({
      UrlList: z.array(z.string()).nullish(),
    })
    .nullish(),
});

const directImageSchema = z.object({
  imageURL: z
    .object({
      urlList: z.array(z.string()).nullish(),
    })
    .nullish(),
});

const directDetailSchema = z.object({
  __DEFAULT_SCOPE__: z.object({
    "webapp.video-detail": z
      .object({
        statusCode: z.number().optional(),
        itemInfo: z
          .object({
            itemStruct: z
              .object({
                desc: z.string().nullish(),
                author: z
                  .object({
                    nickname: z.string().nullish(),
                    uniqueId: z.string().nullish(),
                  })
                  .nullish(),
                video: z
                  .object({
                    duration: z.number().nullish(),
                    cover: z.string().nullish(),
                    originCover: z.string().nullish(),
                    playAddr: z.string().nullish(),
                    bitrateInfo: z.array(directBitrateSchema).nullish(),
                  })
                  .nullish(),
                music: z
                  .object({
                    playUrl: z.string().nullish(),
                  })
                  .nullish(),
                imagePost: z
                  .object({
                    images: z.array(directImageSchema).nullish(),
                    cover: directImageSchema.nullish(),
                  })
                  .nullish(),
              })
              .nullish(),
          })
          .nullish(),
      })
      .nullish(),
  }),
});

function nonEmpty(value: string | null | undefined): string | null {
  return value && value.trim() !== "" ? value.trim() : null;
}

function allowedMedia(value: string | null | undefined): string | null {
  const url = nonEmpty(value);
  return url && isAllowedMediaUrl(url) ? url : null;
}

function collectSetCookies(headers: Headers, jar: Map<string, string>) {
  const withGet = headers as Headers & { getSetCookie?: () => string[] };
  const raw = withGet.getSetCookie?.() ?? (headers.get("set-cookie") ? [headers.get("set-cookie")!] : []);
  for (const entry of raw) {
    const pair = entry.split(";")[0]?.trim();
    if (!pair) continue;
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    const name = pair.slice(0, eq).trim();
    const val = pair.slice(eq + 1).trim();
    if (name && val) jar.set(name, val);
  }
}

function serializeCookieJar(jar: Map<string, string>): string {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function pickBestDirectVideo(
  playAddr: string | null | undefined,
  bitrateInfo: Array<z.infer<typeof directBitrateSchema>> | null | undefined,
): string | null {
  const entries = Array.isArray(bitrateInfo) ? bitrateInfo : [];
  const candidates: Array<{ url: string; bitrate: number; isH264: boolean }> = [];

  for (const entry of entries) {
    const url = (entry.PlayAddr?.UrlList ?? []).map(allowedMedia).find((u): u is string => u !== null);
    if (!url) continue;
    const codec = (entry.CodecType ?? "").toLowerCase();
    const isH264 = codec === "" || (!codec.includes("265") && !codec.includes("hevc") && !codec.includes("bytevc1"));
    candidates.push({ url, bitrate: entry.Bitrate ?? 0, isH264 });
  }

  // Prefer highest-bitrate H.264 (universal playback on phones & browsers), then highest bitrate overall.
  candidates.sort((a, b) => {
    if (a.isH264 !== b.isH264) return a.isH264 ? -1 : 1;
    return b.bitrate - a.bitrate;
  });

  if (candidates[0]) return candidates[0].url;
  return allowedMedia(playAddr);
}

function pickSlideshowImage(entry: z.infer<typeof directImageSchema>): string | null {
  const urls = (entry.imageURL?.urlList ?? []).map(allowedMedia).filter((u): u is string => u !== null);
  if (urls.length === 0) return null;
  // Prefer JPEG over WebP/HEIC for best compatibility with iOS Photos and CapCut.
  const jpeg = urls.find((u) => /\.jpe?g(?:[?#]|$)/i.test(u));
  return jpeg ?? urls[0] ?? null;
}

/** Parses TikTok's `__UNIVERSAL_DATA_FOR_REHYDRATION__` HTML payload. Exported for unit tests. */
export function parseTikTokVideoHtml(html: string, mediaCookie?: string): MediaInfo | null {
  const match = html.match(UNIVERSAL_DATA_SCRIPT);
  if (!match?.[1]) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(match[1]);
  } catch {
    return null;
  }

  const parsed = directDetailSchema.safeParse(raw);
  if (!parsed.success) return null;

  const detail = parsed.data.__DEFAULT_SCOPE__["webapp.video-detail"];
  if (!detail || (detail.statusCode !== undefined && detail.statusCode !== 0)) return null;

  const item = detail.itemInfo?.itemStruct;
  if (!item) return null;

  const images = (item.imagePost?.images ?? []).map(pickSlideshowImage).filter((u): u is string => u !== null);
  const video = images.length === 0 ? pickBestDirectVideo(item.video?.playAddr, item.video?.bitrateInfo) : null;
  const audio = allowedMedia(item.music?.playUrl);

  if (!video && !audio && images.length === 0) return null;

  const cover =
    nonEmpty(item.video?.cover) ??
    nonEmpty(item.video?.originCover) ??
    (item.imagePost?.cover ? pickSlideshowImage(item.imagePost.cover) : null) ??
    images[0] ??
    null;

  const author = nonEmpty(item.author?.nickname) ?? nonEmpty(item.author?.uniqueId) ?? "";
  const durationSec =
    typeof item.video?.duration === "number" && Number.isFinite(item.video.duration) && item.video.duration > 0
      ? item.video.duration
      : null;

  return {
    title: (item.desc ?? "").trim(),
    author,
    cover,
    durationSec,
    video,
    audio,
    images,
    mediaCookie: mediaCookie || undefined,
    mediaReferer: "https://www.tiktok.com/",
  };
}

/** Direct TikTok HTML resolver (no third party). Follows short-link redirects strictly within *.tiktok.com. */
export class DirectTikTokProvider {
  async tryResolve(inputUrl: string): Promise<MediaInfo | null> {
    let current = normalizeTikTokUrl(inputUrl);
    if (!current) return null;

    const jar = new Map<string, string>();
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      let response: Response;
      try {
        const cookie = serializeCookieJar(jar);
        response = await fetch(current, {
          headers: cookie ? { ...DIRECT_HEADERS, Cookie: cookie } : DIRECT_HEADERS,
          redirect: "manual",
          cache: "no-store",
          signal: AbortSignal.timeout(DIRECT_TIMEOUT_MS),
        });
      } catch {
        return null;
      }

      collectSetCookies(response.headers, jar);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return null;
        let nextUrl: string;
        try {
          nextUrl = new URL(location, current).toString();
        } catch {
          return null;
        }
        const safeNext = normalizeTikTokUrl(nextUrl);
        if (!safeNext) return null;
        current = safeNext;
        continue;
      }

      if (!response.ok) return null;
      const html = await response.text();
      if (html.includes("SlardarWAF")) return null;
      return parseTikTokVideoHtml(html, serializeCookieJar(jar));
    }

    return null;
  }
}

/** Third-party TikWM resolver, kept as an automatic fallback when TikTok triggers WAF on server IPs. */
export class TikwmProvider implements TikTokProvider {
  readonly name = "tikwm";

  async resolve(url: string): Promise<MediaInfo> {
    const form = new FormData();
    form.append("url", url);

    let response: Response;
    try {
      response = await fetch(TIKWM_ENDPOINT, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; QPTeam/1.0)" },
      });
    } catch {
      throw new AppError("UPSTREAM_ERROR");
    }
    if (!response.ok) throw new AppError("UPSTREAM_ERROR");

    const parsed = tikwmSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new AppError("UPSTREAM_ERROR");

    // The resolver reports bad or private links with a non-zero code.
    if (parsed.data.code !== 0 || !parsed.data.data) {
      throw new AppError("NOT_FOUND", "Không tìm thấy video. Link có thể sai hoặc video đang riêng tư.");
    }

    const d = parsed.data.data;
    const images = (d.images ?? []).filter((u) => u.trim() !== "");
    const author = nonEmpty(d.author?.nickname) ?? nonEmpty(d.author?.unique_id) ?? "";
    return {
      title: (d.title ?? "").trim(),
      author,
      cover: nonEmpty(d.cover),
      durationSec: typeof d.duration === "number" ? d.duration : null,
      video: images.length === 0 ? nonEmpty(d.play) : null,
      audio: nonEmpty(d.music),
      images,
      mediaReferer: "https://www.tikwm.com/",
    };
  }
}

/** Default free provider: resolves directly from TikTok first, then falls back to TikWM on WAF/blocks. */
export class FreeProvider implements TikTokProvider {
  readonly name = "free";
  private readonly direct = new DirectTikTokProvider();
  private readonly fallback = new TikwmProvider();

  async resolve(url: string): Promise<MediaInfo> {
    const directInfo = await this.direct.tryResolve(url);
    if (directInfo) return directInfo;
    return this.fallback.resolve(url);
  }
}

/** Placeholder for the paid API (docs/04-architecture.md §3.2). Not enabled in v1. */
class PaidProvider implements TikTokProvider {
  readonly name = "paid";
  async resolve(): Promise<MediaInfo> {
    throw new AppError("UPSTREAM_ERROR", "Nguồn trả phí chưa được bật.");
  }
}

export function getProvider(): TikTokProvider {
  const name = process.env.TIKTOK_PROVIDER ?? "free";
  return name === "paid" ? new PaidProvider() : new FreeProvider();
}

/** Resolving the same link again within 10 minutes reuses the result: fewer upstream calls. */
const CACHE_TTL_MS = 10 * 60_000;
const cache = new Map<string, { value: MediaInfo; expires: number }>();

export function invalidateTikTokCache(url: string) {
  cache.delete(url);
}

export function clearTikTokCache() {
  cache.clear();
}

export async function resolveCached(url: string): Promise<MediaInfo> {
  const now = Date.now();
  const hit = cache.get(url);
  if (hit && hit.expires > now) return hit.value;
  const value = await getProvider().resolve(url);
  cache.set(url, { value, expires: now + CACHE_TTL_MS });
  // Keep the map small: drop expired entries whenever we write.
  for (const [key, entry] of cache) if (entry.expires <= now) cache.delete(key);
  return value;
}

/** Explicit TikWM fallback when a cached direct TikTok CDN URL fails at stream time (e.g. 403/expired cookie). */
export async function resolveTikTokFallback(url: string): Promise<MediaInfo> {
  const value = await new TikwmProvider().resolve(url);
  cache.set(url, { value, expires: Date.now() + CACHE_TTL_MS });
  return value;
}
