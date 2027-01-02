import { after } from "next/server";
import { z } from "zod";
import { fetchTrendVideoFile, getTrendVideo, getTrendVideoInfo } from "@/features/trends/service";
import { forgetTrendVideo, queueTrendVideos } from "@/features/trends/video";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES, fail, type ErrorCode } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { slugify } from "@/lib/slug";
import { openStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

function error(code: ErrorCode, message?: string) {
  return Response.json(fail(code, message), {
    status: ERROR_CODES[code].status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Content-Disposition with an ASCII fallback plus the UTF-8 name, so Vietnamese titles survive. */
function attachment(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

function fileName(title: string): string {
  const clean = title
    .normalize("NFC")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();
  return `${clean || slugify(title, "video-trend")}.mp4`;
}

/** Streams the saved H.264 file with Range support (seeking, progressive playback). Null if the file is gone. */
async function servedFile(key: string, request: Request, title: string, download: boolean): Promise<Response | null> {
  let result: Awaited<ReturnType<typeof openStored>>;
  try {
    result = await openStored(key, request.headers.get("range"));
  } catch (cause) {
    if (cause instanceof AppError && cause.code === "NOT_FOUND") return null;
    throw cause;
  }
  const cacheControl = "private, max-age=86400";
  if (result.status === 416) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${result.size}`, "Cache-Control": cacheControl },
    });
  }
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Content-Length": String(result.end - result.start + 1),
    "Content-Disposition": download ? attachment(fileName(title)) : "inline",
  };
  if (result.status === 206) headers["Content-Range"] = `bytes ${result.start}-${result.end}/${result.size}`;
  return new Response(result.stream, { status: result.status, headers });
}

/**
 * The video (with sound) of a published Edit CapCut trend (docs/04-architecture.md §3.1.1).
 * Saved on the VPS → streamed from disk. Not saved yet → redirect to a fresh source link and queue the
 * download. `?download=1` sends the MP4 as a file.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return error("UNAUTHENTICATED");
  if (!isAccountActive(session.user) || !can(session.user, "trend:read")) return error("FORBIDDEN");

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return error("NOT_FOUND");
  const download = new URL(request.url).searchParams.get("download") === "1";

  try {
    const info = await getTrendVideoInfo(id);
    if (info.videoKey) {
      const served = await servedFile(info.videoKey, request, info.title, download);
      if (served) return served;
      await forgetTrendVideo(id);
    }
    after(queueTrendVideos);

    const video = await getTrendVideo(id);
    if (!video) return error("NOT_FOUND", "Mẫu này không có video để tải. Bấm giữa thẻ để xem ở trang gốc.");

    if (!download) {
      return new Response(null, {
        status: 302,
        // Never cache the fallback: once the file is saved the same URL must serve it.
        headers: { Location: video.url, "Cache-Control": "no-store" },
      });
    }

    const upstream = await fetchTrendVideoFile(video);
    const headers: Record<string, string> = {
      "Content-Type": "video/mp4",
      "Content-Disposition": attachment(fileName(video.title)),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    const length = upstream.headers.get("content-length");
    if (length) headers["Content-Length"] = length;
    return new Response(upstream.body, { headers });
  } catch (cause) {
    if (cause instanceof AppError) return error(cause.code);
    console.error("[trends] video lookup failed", cause);
    return error("UPSTREAM_ERROR");
  }
}
