import "server-only";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { downloads, users, type downloadKind } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { writeAudit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { isAllowedInstagramMediaUrl, isInstagramUrl, normalizeInstagramUrl } from "@/lib/instagram-link";
import { resolveInstagramCached } from "@/lib/instagram-provider";
import { getInstagramSessionId } from "@/lib/settings";
import { buildFileName, isAllowedMediaUrl, normalizeTikTokUrl } from "@/lib/tiktok-link";
import { resolveCached, resolveTikTokFallback } from "@/lib/tiktok-provider";
import type { MediaPlatform, MediaPreview } from "./types";
import { buildZip, type ZipEntry } from "./zip";

export type Kind = (typeof downloadKind.enumValues)[number];
export type PreviewImageKind = "image" | "video" | "cover";

type ResolvedMedia = {
  platform: MediaPlatform;
  canonicalUrl: string;
  title: string;
  author: string;
  cover: string | null;
  durationSec: number | null;
  videos: string[];
  videoCovers: Array<string | null>;
  audio: string | null;
  images: string[];
  mediaCookie?: string;
  mediaReferer?: string;
};

const FETCH_TIMEOUT_MS = 60_000;
const MAX_REDIRECTS = 4;
const MAX_ZIP_IMAGES = 35;
const MAX_ZIP_BYTES = 150 * 1024 * 1024;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const TIKTOK_MEDIA_HEADERS = {
  Referer: "https://www.tikwm.com/",
  "User-Agent": BROWSER_UA,
};
const INSTAGRAM_MEDIA_HEADERS = {
  Referer: "https://www.instagram.com/",
  "User-Agent": BROWSER_UA,
  Accept: "*/*",
};

function parseDownloadTarget(input: string): { platform: MediaPlatform; url: string } {
  const tiktok = normalizeTikTokUrl(input);
  if (tiktok) return { platform: "tiktok", url: tiktok };

  const instagram = normalizeInstagramUrl(input);
  if (instagram) return { platform: "instagram", url: instagram };

  if (isInstagramUrl(input)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Link Instagram chưa đúng. Hãy dán link bài đăng hoặc reel (instagram.com/p/... hoặc /reel/...).",
      { url: "Link Instagram chưa đúng." },
    );
  }

  throw new AppError("VALIDATION_ERROR", "Link không hợp lệ. Hãy dán link TikTok hoặc bài đăng Instagram.", {
    url: "Link không hợp lệ.",
  });
}

async function resolveTarget(input: string): Promise<ResolvedMedia> {
  const target = parseDownloadTarget(input);
  if (target.platform === "tiktok") {
    const info = await resolveCached(target.url);
    return {
      platform: "tiktok",
      canonicalUrl: target.url,
      title: info.title,
      author: info.author,
      cover: info.cover,
      durationSec: info.durationSec,
      videos: info.video ? [info.video] : [],
      videoCovers: info.video ? [info.cover] : [],
      audio: info.audio,
      images: info.images,
      mediaCookie: info.mediaCookie,
      mediaReferer: info.mediaReferer,
    };
  }

  const sessionId = await getInstagramSessionId();
  const info = await resolveInstagramCached(target.url, { sessionId: sessionId || undefined });
  return {
    platform: "instagram",
    canonicalUrl: info.canonicalUrl,
    title: info.title,
    author: info.author,
    cover: info.cover,
    durationSec: info.durationSec,
    videos: info.videos.map((v) => v.url),
    videoCovers: info.videos.map((v) => v.cover),
    audio: null,
    images: info.images,
  };
}

function previewProxyHref(canonicalUrl: string, kind: PreviewImageKind, index = 0): string {
  const params = new URLSearchParams({ url: canonicalUrl });
  if (kind !== "image") params.set("kind", kind);
  params.set("index", String(index));
  return `/api/downloads/preview?${params.toString()}`;
}

/** Preview: title, author, cover and which downloads exist. No media is fetched or logged. */
export async function previewMedia(input: string): Promise<MediaPreview> {
  const info = await resolveTarget(input);
  const images = info.images.map((_, index) => index);
  const videos = info.videos.map((_, index) => index);

  if (info.platform === "instagram") {
    // Instagram CDNs send Cross-Origin-Resource-Policy: same-origin, so previews go through our proxy.
    const cover = info.cover
      ? images.length > 0 && info.cover === info.images[0]
        ? previewProxyHref(info.canonicalUrl, "image", 0)
        : previewProxyHref(info.canonicalUrl, "cover", 0)
      : null;
    return {
      platform: "instagram",
      url: info.canonicalUrl,
      title: info.title,
      author: info.author,
      cover,
      durationSec: info.durationSec,
      hasVideo: videos.length > 0,
      hasAudio: false,
      videos,
      videoThumbs: videos.map((index) =>
        info.videoCovers[index] ? previewProxyHref(info.canonicalUrl, "video", index) : "",
      ),
      images,
      imageThumbs: images.map((index) => previewProxyHref(info.canonicalUrl, "image", index)),
    };
  }

  return {
    platform: "tiktok",
    url: info.canonicalUrl,
    title: info.title,
    author: info.author,
    cover: info.cover,
    durationSec: info.durationSec,
    hasVideo: videos.length > 0,
    hasAudio: info.audio !== null,
    videos,
    videoThumbs: videos.map((index) => {
      const thumb = info.videoCovers[index];
      return thumb && isAllowedMediaUrl(thumb) ? thumb : "";
    }),
    images,
    // Shown as <img> next to each "Tải ảnh N" button; only TikTok CDN links reach the browser.
    imageThumbs: info.images.map((image) => (isAllowedMediaUrl(image) ? image : "")),
  };
}

function pickRemote(info: ResolvedMedia, kind: Kind, index: number): { remote: string; ext: string } {
  if (kind === "video" && info.videos[index]) return { remote: info.videos[index], ext: "mp4" };
  if (kind === "audio" && info.audio) return { remote: info.audio, ext: "mp3" };
  if (kind === "image" && info.images[index]) return { remote: info.images[index], ext: "jpg" };
  throw new AppError("NOT_FOUND", "Không có tệp này cho liên kết đã chọn.");
}

function imageExtFromContentType(contentType: string | null): string {
  const mime = (contentType ?? "").split(";")[0]?.trim().toLowerCase();
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

function isAllowedRemoteForPlatform(url: string, platform: MediaPlatform): boolean {
  return platform === "instagram" ? isAllowedInstagramMediaUrl(url) : isAllowedMediaUrl(url);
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
 * is re-checked against the platform allow-list; following blindly would let a CDN reach internal hosts (SSRF).
 */
async function fetchRemote(
  remote: string,
  platform: MediaPlatform,
  options?: { cookie?: string; referer?: string },
): Promise<Response> {
  const baseHeaders = platform === "instagram" ? INSTAGRAM_MEDIA_HEADERS : TIKTOK_MEDIA_HEADERS;
  const headers: Record<string, string> = {
    ...baseHeaders,
    ...(options?.referer ? { Referer: options.referer } : {}),
    ...(options?.cookie ? { Cookie: options.cookie } : {}),
  };
  let current = remote;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isAllowedRemoteForPlatform(current, platform)) {
      throw new AppError("UPSTREAM_ERROR", "Nguồn trả về một liên kết không an toàn.");
    }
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
    // Runtime safety net: if a fetch implementation followed a redirect anyway, check the final URL.
    if (response.url && !isAllowedRemoteForPlatform(response.url, platform)) {
      throw new AppError("UPSTREAM_ERROR", "Nguồn trả về một liên kết không an toàn.");
    }
    return response;
  }
  throw new AppError("UPSTREAM_ERROR", "Nguồn chuyển hướng quá nhiều lần.");
}

/**
 * Streams a thumbnail/preview image to the browser without logging a download.
 * Keeps raw Instagram CDN URLs off the client and avoids CORP blocks.
 */
export async function streamPreviewImage(params: { input: string; kind?: PreviewImageKind; index: number }) {
  const info = await resolveTarget(params.input);
  const kind = params.kind ?? "image";
  let remote: string | null | undefined;
  if (kind === "cover") {
    remote = info.cover;
  } else if (kind === "video") {
    remote = info.videoCovers[params.index] ?? (params.index === 0 ? info.cover : null);
  } else {
    remote = info.images[params.index];
  }
  if (!remote) throw new AppError("NOT_FOUND", "Không có ảnh xem trước cho mục này.");

  const upstream = await fetchRemote(remote, info.platform, {
    cookie: info.mediaCookie,
    referer: info.mediaReferer,
  });
  const rawType = (upstream.headers.get("content-type") ?? "image/jpeg").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!rawType.startsWith("image/")) {
    throw new AppError("UPSTREAM_ERROR", "Nguồn không trả về tệp ảnh hợp lệ.");
  }

  return {
    body: upstream.body!,
    contentType: rawType,
    contentLength: upstream.headers.get("content-length"),
  };
}

/**
 * Streams one file to the member. Order: resolve → pick media → fetch → log → stream.
 * The browser never sees the remote media URL, and only watermark-free media is ever returned.
 */
export async function streamMedia(params: { userId: string; input: string; kind: Kind; index: number }) {
  let info = await resolveTarget(params.input);
  let picked = pickRemote(info, params.kind, params.index);

  let upstream: Response;
  try {
    try {
      upstream = await fetchRemote(picked.remote, info.platform, {
        cookie: info.mediaCookie,
        referer: info.mediaReferer,
      });
    } catch (firstError) {
      // If a direct TikTok CDN link failed (e.g. expired tt_chain_token), retry once via TikWM fallback.
      if (info.platform === "tiktok" && info.mediaReferer === "https://www.tiktok.com/") {
        const fb = await resolveTikTokFallback(info.canonicalUrl);
        info = {
          platform: "tiktok",
          canonicalUrl: info.canonicalUrl,
          title: fb.title,
          author: fb.author,
          cover: fb.cover,
          durationSec: fb.durationSec,
          videos: fb.video ? [fb.video] : [],
          videoCovers: fb.video ? [fb.cover] : [],
          audio: fb.audio,
          images: fb.images,
          mediaCookie: fb.mediaCookie,
          mediaReferer: fb.mediaReferer,
        };
        picked = pickRemote(info, params.kind, params.index);
        upstream = await fetchRemote(picked.remote, "tiktok", {
          cookie: info.mediaCookie,
          referer: info.mediaReferer,
        });
      } else {
        throw firstError;
      }
    }
  } catch (error) {
    await logDownload({
      userId: params.userId,
      sourceUrl: info.canonicalUrl,
      kind: params.kind,
      title: info.title,
      author: info.author,
      status: "failed",
      error: error instanceof AppError ? error.code : "fetch",
    });
    throw error;
  }

  const ext = params.kind === "image" ? imageExtFromContentType(upstream.headers.get("content-type")) : picked.ext;
  const indexed = params.kind === "image" || (params.kind === "video" && info.videos.length > 1);
  const fileName = buildFileName(
    {
      author: info.author,
      title: info.title,
      index: indexed ? params.index : undefined,
      fallback: info.platform,
    },
    ext,
  );
  await logDownload({
    userId: params.userId,
    sourceUrl: info.canonicalUrl,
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
 * Downloads every image of a slideshow/carousel post as one ZIP.
 * All images are fetched first, so a failure returns a clear error instead of a broken archive.
 */
export async function buildImagesZip(params: { userId: string; input: string }) {
  const info = await resolveTarget(params.input);
  if (info.images.length === 0) throw new AppError("NOT_FOUND", "Link này không phải bài ảnh.");
  if (info.images.length > MAX_ZIP_IMAGES) {
    throw new AppError("VALIDATION_ERROR", `Bài ảnh có quá nhiều ảnh (tối đa ${MAX_ZIP_IMAGES}). Hãy tải từng ảnh.`);
  }

  const entries: ZipEntry[] = [];
  let totalBytes = 0;
  try {
    for (const [index, remote] of info.images.entries()) {
      const response = await fetchRemote(remote, info.platform, {
        cookie: info.mediaCookie,
        referer: info.mediaReferer,
      });
      const data = new Uint8Array(await response.arrayBuffer());
      totalBytes += data.byteLength;
      if (totalBytes > MAX_ZIP_BYTES) {
        throw new AppError("VALIDATION_ERROR", "Bài ảnh quá lớn để tải một lúc. Hãy tải từng ảnh.");
      }
      const ext = imageExtFromContentType(response.headers.get("content-type"));
      entries.push({
        name: buildFileName({ author: info.author, title: info.title, index, fallback: info.platform }, ext),
        data,
      });
    }
  } catch (error) {
    await logDownload({
      userId: params.userId,
      sourceUrl: info.canonicalUrl,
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
    sourceUrl: info.canonicalUrl,
    kind: "image",
    title: info.title,
    author: info.author,
    status: "ok",
  });

  return {
    body: archive,
    fileName: buildFileName({ author: info.author, title: info.title, fallback: info.platform }, "zip"),
  };
}

/** Matches download rows whose source link is an Instagram post (same hosts as detectPlatformFromUrl). */
const INSTAGRAM_SOURCE = sql`${downloads.sourceUrl} ~* '^https?://([^/]*\\.)?(instagram\\.com|instagr\\.am)(/|$)'`;

export async function listMyDownloads(userId: string, platform: MediaPlatform, limit = 20) {
  return db
    .select({
      id: downloads.id,
      kind: downloads.kind,
      title: downloads.title,
      sourceUrl: downloads.sourceUrl,
      status: downloads.status,
      createdAt: downloads.createdAt,
    })
    .from(downloads)
    .where(
      and(eq(downloads.userId, userId), platform === "instagram" ? INSTAGRAM_SOURCE : sql`not ${INSTAGRAM_SOURCE}`),
    )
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
