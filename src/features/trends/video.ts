import "server-only";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { and, desc, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { trendItems } from "@/db/schema";
import { fetchTemplate } from "@/lib/capcut";
import { isCapcutVideoUrl, parseCapcutLink } from "@/lib/capcut-links";
import { AppError } from "@/lib/errors";
import { getTrendCoverImage, trendCoverKey } from "@/lib/image-variants";
import { emit } from "@/lib/realtime";
import { deleteStored, moveIntoStorage, storagePath } from "@/lib/storage";
import { isAllowedMediaUrl, normalizeTikTokUrl } from "@/lib/tiktok-link";
import { resolveCached } from "@/lib/tiktok-provider";
import { ffmpegArgs, frameArgs, MAX_VIDEO_ATTEMPTS, trendVideoKey, videoCodecFromProbe } from "./video-encode";

/**
 * Trend videos saved on the VPS (docs/04-architecture.md §3.1.1). Source links expire and many CapCut
 * previews are HEVC, so each published trend with a `video_url` is downloaded once, converted to H.264 when
 * needed, and served from disk.
 */

export type TrendVideo = {
  url: string;
  title: string;
  isAllowed: (url: string) => boolean;
  headers?: Record<string, string>;
};

const FETCH_TIMEOUT_MS = 60_000;
const MAX_REDIRECTS = 4;
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;
const FFMPEG_TIMEOUT_MS = 3 * 60_000;
const BATCH_SIZE = 20;
const RETRY_AFTER_MS = 10 * 60_000;

/** The source MP4 of an Edit CapCut trend: CapCut template preview or watermark-free TikTok video. */
export async function resolveSourceVideo(url: string, title: string): Promise<TrendVideo | null> {
  const template = parseCapcutLink(url);
  if (template?.kind === "template") {
    const page = await fetchTemplate(template.id);
    return page?.videoUrl && isCapcutVideoUrl(page.videoUrl)
      ? { url: page.videoUrl, title, isAllowed: isCapcutVideoUrl }
      : null;
  }
  const tiktokUrl = template ? null : normalizeTikTokUrl(url);
  if (!tiktokUrl) throw new AppError("NOT_FOUND");
  const info = await resolveCached(tiktokUrl);
  if (!info.video || !isAllowedMediaUrl(info.video)) return null;
  const headers: Record<string, string> = {};
  if (info.mediaReferer) headers.Referer = info.mediaReferer;
  if (info.mediaCookie) headers.Cookie = info.mediaCookie;
  return {
    url: info.video,
    title: title || info.title,
    isAllowed: isAllowedMediaUrl,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
  };
}

/** Fetches a source video, following redirects by hand and re-checking every hop's host (SSRF). */
export async function fetchSourceVideo(video: TrendVideo): Promise<Response> {
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    ...video.headers,
  };
  let current = video.url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!video.isAllowed(current)) throw new AppError("UPSTREAM_ERROR", "Nguồn trả về một liên kết không an toàn.");
    let response: Response;
    try {
      response = await fetch(current, {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch {
      throw new AppError("UPSTREAM_ERROR");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new AppError("UPSTREAM_ERROR");
      current = new URL(location, current).toString();
      continue;
    }
    if (!response.ok || !response.body) throw new AppError("UPSTREAM_ERROR");
    return response;
  }
  throw new AppError("UPSTREAM_ERROR", "Nguồn chuyển hướng quá nhiều lần.");
}

const MAX_COVER_BYTES = 8 * 1024 * 1024;
const COVER_TIMEOUT_MS = 8_000;
// TikTok and CapCut picture hosts: the only places a cover may be fetched from (SSRF).
const COVER_HOST = /(^|\.)(tiktokcdn(-[a-z]+)?\.com|ibyteimg\.com|ibytedtos\.com|capcutcdn(-[a-z]+)?\.com)$/;

export function isAllowedCoverUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.port === "" && COVER_HOST.test(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

async function fetchCover(coverUrl: string): Promise<Uint8Array | null> {
  if (!isAllowedCoverUrl(coverUrl)) return null;
  try {
    const response = await fetch(coverUrl, { redirect: "error", signal: AbortSignal.timeout(COVER_TIMEOUT_MS) });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) return null;
    const data = new Uint8Array(await response.arrayBuffer());
    return data.byteLength > 0 && data.byteLength <= MAX_COVER_BYTES ? data : null;
  } catch {
    return null;
  }
}

/** One still frame of a saved trend video. */
async function videoFrame(videoKey: string): Promise<Uint8Array | null> {
  const tmpDir = storagePath("tmp/trend");
  await mkdir(tmpDir, { recursive: true });
  const output = path.join(tmpDir, `${randomUUID()}.jpg`);
  try {
    const result = await runFfmpeg(frameArgs(storagePath(videoKey), output));
    return result.code === 0 ? new Uint8Array(await readFile(output)) : null;
  } catch {
    return null;
  } finally {
    await rm(output, { force: true });
  }
}

const COVER_RETRY_MS = 10 * 60_000;
const coverFailures = new Map<string, number>();

/**
 * Cover of a trend as a small WebP kept on the server. TikTok's picture links expire after about two
 * days, so the picture is copied on first view; once the link is dead a frame of the saved video is used.
 */
export async function getTrendCover(trendId: string, canSeeUnpublished: boolean): Promise<Uint8Array<ArrayBuffer>> {
  const [trend] = await db
    .select({ status: trendItems.status, coverUrl: trendItems.coverUrl, videoKey: trendItems.videoKey })
    .from(trendItems)
    .where(eq(trendItems.id, trendId))
    .limit(1);
  if (!trend || (trend.status !== "published" && !canSeeUnpublished)) throw new AppError("NOT_FOUND");
  if (Date.now() - (coverFailures.get(trendId) ?? 0) < COVER_RETRY_MS) throw new AppError("NOT_FOUND");
  return getTrendCoverImage(trendId, async () => {
    const picture =
      (trend.coverUrl ? await fetchCover(trend.coverUrl) : null) ??
      (trend.videoKey ? await videoFrame(trend.videoKey) : null);
    if (picture) return picture;
    if (coverFailures.size > 1_000) coverFailures.clear();
    coverFailures.set(trendId, Date.now());
    throw new AppError("NOT_FOUND");
  });
}

function ffmpegPath(): string {
  return process.env.FFMPEG_PATH?.trim() || "ffmpeg";
}

/** Runs ffmpeg and returns its exit code and error output. */
function runFfmpeg(args: string[]): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    // ffmpeg lives outside the project; without the ignore comment the build ships the whole repo.
    const child = spawn(/*turbopackIgnore: true*/ ffmpegPath(), args, {
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      if (stderr.length < 64_000) stderr += chunk;
    });
    const timer = setTimeout(() => child.kill(), FFMPEG_TIMEOUT_MS);
    child.on("error", (cause) => {
      clearTimeout(timer);
      reject(cause);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stderr });
    });
  });
}

async function download(response: Response, file: string): Promise<void> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_VIDEO_BYTES) throw new Error("video too large");
  let received = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      received += chunk.byteLength;
      callback(received > MAX_VIDEO_BYTES ? new Error("video too large") : null, chunk);
    },
  });
  const body = Readable.fromWeb(response.body as unknown as WebReadableStream<Uint8Array>);
  await pipeline(body, limit, createWriteStream(file));
}

/** Downloads one trend's video, converts it to browser-safe H.264 and stores it. Returns the storage key. */
async function saveTrendVideo(trend: { id: string; url: string | null; title: string }): Promise<string> {
  if (!trend.url) throw new Error("trend has no video");
  const source = await resolveSourceVideo(trend.url, trend.title);
  if (!source) throw new Error("source has no video");

  const tmpDir = storagePath("tmp/trend");
  await mkdir(tmpDir, { recursive: true });
  const input = path.join(tmpDir, `${randomUUID()}.src`);
  const output = path.join(tmpDir, `${randomUUID()}.mp4`);
  try {
    await download(await fetchSourceVideo(source), input);
    const probe = await runFfmpeg(["-hide_banner", "-i", input]);
    const codec = videoCodecFromProbe(probe.stderr);
    if (!codec) throw new Error("no video stream");
    const encoded = await runFfmpeg(ffmpegArgs(codec, input, output));
    if (encoded.code !== 0) throw new Error(`ffmpeg failed: ${encoded.stderr.slice(-300)}`);
    const key = trendVideoKey(trend.id);
    await moveIntoStorage(output, key);
    return key;
  } finally {
    await rm(input, { force: true });
    await rm(output, { force: true });
  }
}

/** A file saved by an earlier run whose database update failed: link it instead of downloading again. */
async function existingFile(trendId: string): Promise<string | null> {
  const key = trendVideoKey(trendId);
  try {
    return (await stat(storagePath(key))).size > 0 ? key : null;
  } catch {
    return null;
  }
}

async function processBatch(): Promise<number> {
  const now = new Date();
  const due = await db
    .select({ id: trendItems.id, url: trendItems.videoUrl, title: trendItems.title })
    .from(trendItems)
    .where(
      and(
        eq(trendItems.status, "published"),
        isNotNull(trendItems.videoUrl),
        isNull(trendItems.videoKey),
        lt(trendItems.videoAttempts, MAX_VIDEO_ATTEMPTS),
        or(
          isNull(trendItems.videoAttemptedAt),
          lt(trendItems.videoAttemptedAt, new Date(now.getTime() - RETRY_AFTER_MS)),
        ),
      ),
    )
    .orderBy(desc(trendItems.publishedAt))
    .limit(BATCH_SIZE);

  for (const trend of due) {
    await db
      .update(trendItems)
      .set({ videoAttempts: sql`${trendItems.videoAttempts} + 1`, videoAttemptedAt: new Date() })
      .where(eq(trendItems.id, trend.id));
    try {
      const key = (await existingFile(trend.id)) ?? (await saveTrendVideo(trend));
      const saved = await db
        .update(trendItems)
        .set({ videoKey: key })
        .where(eq(trendItems.id, trend.id))
        .returning({ id: trendItems.id });
      // Deleted while converting: drop the orphan file.
      if (saved.length === 0) await deleteStored(key);
      else {
        await emit("trend.updated", { id: trend.id });
        // Copy the cover while its link is still alive; the card falls back to a video frame otherwise.
        coverFailures.delete(trend.id);
        await getTrendCover(trend.id, true).catch(() => undefined);
      }
    } catch (cause) {
      console.error(`[trends] video ${trend.id} not saved:`, cause instanceof Error ? cause.message : cause);
    }
  }
  return due.length;
}

type QueueState = { running: boolean; again: boolean };
const globalQueue = globalThis as typeof globalThis & { __trendVideoQueue?: QueueState };

/**
 * Saves videos of published trends that do not have one yet, one at a time. Called from `after()` when
 * trends are published or a video is requested; overlapping calls only schedule one more pass.
 */
export async function queueTrendVideos(): Promise<void> {
  const queue = (globalQueue.__trendVideoQueue ??= { running: false, again: false });
  if (queue.running) {
    queue.again = true;
    return;
  }
  queue.running = true;
  try {
    let pass = 0;
    do {
      queue.again = false;
      pass += 1;
      const handled = await processBatch();
      if (handled === BATCH_SIZE) queue.again = true;
    } while (queue.again && pass < 10);
  } catch (cause) {
    console.error("[trends] video queue failed", cause);
  } finally {
    queue.running = false;
  }
}

/** A saved file went missing (e.g. storage wiped): forget it so the queue downloads it again. */
export async function forgetTrendVideo(trendId: string): Promise<void> {
  await db
    .update(trendItems)
    .set({ videoKey: null, videoAttempts: 0, videoAttemptedAt: null })
    .where(eq(trendItems.id, trendId));
}

/** Removes the saved video and cover of a deleted trend. */
export async function deleteTrendFiles(trendId: string, videoKey: string | null): Promise<void> {
  try {
    await deleteStored(trendCoverKey(trendId));
    if (!videoKey) return;
    await deleteStored(videoKey);
  } catch (cause) {
    console.error("[trends] video file not deleted", cause);
  }
}
