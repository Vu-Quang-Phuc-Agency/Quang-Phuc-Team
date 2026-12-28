import "server-only";
import { desc, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { downloads, users, type downloadKind } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { writeAudit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { buildFileName, isAllowedMediaUrl, normalizeTikTokUrl } from "@/lib/tiktok-link";
import { resolveCached, type MediaInfo } from "@/lib/tiktok-provider";
import { buildZip, type ZipEntry } from "./zip";

export type Kind = (typeof downloadKind.enumValues)[number];

const FETCH_TIMEOUT_MS = 60_000;
const MAX_REDIRECTS = 4;
const MAX_ZIP_IMAGES = 35;
const MAX_ZIP_BYTES = 150 * 1024 * 1024;
const MEDIA_HEADERS = {
  Referer: "https://www.tikwm.com/",
  "User-Agent": "Mozilla/5.0 (compatible; QPTeam/1.0)",
};

function requireTikTokUrl(input: string): string {
  const url = normalizeTikTokUrl(input);
  if (!url) {
    throw new AppError("VALIDATION_ERROR", "Link không hợp lệ. Hãy dán link video TikTok.", {
      url: "Link không hợp lệ.",
    });
  }
  return url;
}

/** Preview: title, author, cover and which downloads exist. No media is fetched or logged. */
export async function previewMedia(input: string) {
  const url = requireTikTokUrl(input);
  const info = await resolveCached(url);
  return {
    url,
    title: info.title,
    author: info.author,
    cover: info.cover,
    durationSec: info.durationSec,
    hasVideo: info.video !== null,
    hasAudio: info.audio !== null,
    images: info.images.map((_, index) => index),
    // Shown as <img> next to each "Tải ảnh N" button; only TikTok CDN links reach the browser.
    imageThumbs: info.images.map((image) => (isAllowedMediaUrl(image) ? image : "")),
  };
}

function pickRemote(info: MediaInfo, kind: Kind, index: number): { remote: string; ext: string } {
  if (kind === "video" && info.video) return { remote: info.video, ext: "mp4" };
  if (kind === "audio" && info.audio) return { remote: info.audio, ext: "mp3" };
  if (kind === "image" && info.images[index]) return { remote: info.images[index], ext: "jpg" };
  throw new AppError("NOT_FOUND", "Không có tệp này cho video đã chọn.");
}

async function logDownload(entry: {
  userId: string;
  sourceUrl: string;
  kind: Kind;
  title: string;
  author: string;
  status: "ok" | "failed";
  error?: string;
}) {
  await db.insert(downloads).values({
    userId: entry.userId,
    sourceUrl: entry.sourceUrl,
    kind: entry.kind,
    title: entry.title,
    author: entry.author,
    status: entry.status,
    error: entry.error ?? null,
  });
}

/**
 * Fetches one media file from the CDN. Redirects are followed manually so every hop
 * is re-checked against the allow-list; following blindly would let a CDN reach internal hosts (SSRF).
 */
async function fetchRemote(remote: string): Promise<Response> {
  let current = remote;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isAllowedMediaUrl(current)) throw new AppError("UPSTREAM_ERROR", "Nguồn trả về một liên kết không an toàn.");
    let response: Response;
    try {
      response = await fetch(current, {
        headers: MEDIA_HEADERS,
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
    // Runtime safety net: if a fetch implementation followed a redirect anyway, check the final URL.
    if (response.url && !isAllowedMediaUrl(response.url)) {
      throw new AppError("UPSTREAM_ERROR", "Nguồn trả về một liên kết không an toàn.");
    }
    return response;
  }
  throw new AppError("UPSTREAM_ERROR", "Nguồn chuyển hướng quá nhiều lần.");
}

/**
 * Streams one file to the member. Order: resolve → pick watermark-free media → fetch → log → stream.
 * The browser never sees the remote media URL, and only watermark-free media is ever returned.
 */
export async function streamMedia(params: { userId: string; input: string; kind: Kind; index: number }) {
  const url = requireTikTokUrl(params.input);
  const info = await resolveCached(url);
  const { remote, ext } = pickRemote(info, params.kind, params.index);

  let upstream: Response;
  try {
    upstream = await fetchRemote(remote);
  } catch (error) {
    await logDownload({
      userId: params.userId,
      sourceUrl: url,
      kind: params.kind,
      title: info.title,
      author: info.author,
      status: "failed",
      error: error instanceof AppError ? error.code : "fetch",
    });
    throw error;
  }

  const fileName = buildFileName(
    { author: info.author, title: info.title, index: params.kind === "image" ? params.index : undefined },
    ext,
  );
  await logDownload({
    userId: params.userId,
    sourceUrl: url,
    kind: params.kind,
    title: info.title,
    author: info.author,
    status: "ok",
  });

  return {
    body: upstream.body!,
    contentType: upstream.headers.get("content-type") ?? "application/octet-stream",
    contentLength: upstream.headers.get("content-length"),
    fileName,
  };
}

/**
 * Downloads every image of a slideshow post as one ZIP.
 * All images are fetched first, so a failure returns a clear error instead of a broken archive.
 */
export async function buildImagesZip(params: { userId: string; input: string }) {
  const url = requireTikTokUrl(params.input);
  const info = await resolveCached(url);
  if (info.images.length === 0) throw new AppError("NOT_FOUND", "Link này không phải bài ảnh.");
  if (info.images.length > MAX_ZIP_IMAGES) {
    throw new AppError("VALIDATION_ERROR", `Bài ảnh có quá nhiều ảnh (tối đa ${MAX_ZIP_IMAGES}). Hãy tải từng ảnh.`);
  }

  const entries: ZipEntry[] = [];
  let totalBytes = 0;
  try {
    for (const [index, remote] of info.images.entries()) {
      const response = await fetchRemote(remote);
      const data = new Uint8Array(await response.arrayBuffer());
      totalBytes += data.byteLength;
      if (totalBytes > MAX_ZIP_BYTES) {
        throw new AppError("VALIDATION_ERROR", "Bài ảnh quá lớn để tải một lúc. Hãy tải từng ảnh.");
      }
      entries.push({
        name: buildFileName({ author: info.author, title: info.title, index }, "jpg"),
        data,
      });
    }
  } catch (error) {
    await logDownload({
      userId: params.userId,
      sourceUrl: url,
      kind: "image",
      title: info.title,
      author: info.author,
      status: "failed",
      error: error instanceof AppError ? error.code : "fetch",
    });
    throw error;
  }

  const archive = buildZip(entries);
  await logDownload({
    userId: params.userId,
    sourceUrl: url,
    kind: "image",
    title: info.title,
    author: info.author,
    status: "ok",
  });

  return {
    body: archive,
    fileName: buildFileName({ author: info.author, title: info.title }, "zip"),
  };
}

export async function listMyDownloads(userId: string, limit = 20) {
  return db
    .select({
      id: downloads.id,
      kind: downloads.kind,
      title: downloads.title,
      status: downloads.status,
      createdAt: downloads.createdAt,
    })
    .from(downloads)
    .where(eq(downloads.userId, userId))
    .orderBy(desc(downloads.createdAt))
    .limit(limit);
}

export async function deleteDownloads(actor: SessionUser, ids: string[]) {
  const removed = await db.delete(downloads).where(inArray(downloads.id, ids)).returning({ id: downloads.id });
  await writeAudit({
    actorId: actor.id,
    action: "download.deleted",
    targetType: "download",
    targetId: removed.length === 1 ? (removed[0]?.id ?? "") : "many",
    meta: { count: removed.length },
  });
  return { removed: removed.length };
}

export async function purgeDownloads(actor: SessionUser, olderThanDays: number) {
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
  const removed = await db.delete(downloads).where(lt(downloads.createdAt, cutoff)).returning({ id: downloads.id });
  await writeAudit({
    actorId: actor.id,
    action: "download.purged",
    targetType: "download",
    targetId: "many",
    meta: { count: removed.length, olderThanDays },
  });
  return { removed: removed.length };
}

export async function listAllDownloads(limit = 100) {
  return db
    .select({
      id: downloads.id,
      kind: downloads.kind,
      title: downloads.title,
      author: downloads.author,
      sourceUrl: downloads.sourceUrl,
      status: downloads.status,
      error: downloads.error,
      createdAt: downloads.createdAt,
      userName: users.name,
      username: users.username,
    })
    .from(downloads)
    .innerJoin(users, eq(users.id, downloads.userId))
    .orderBy(desc(downloads.createdAt))
    .limit(limit);
}
