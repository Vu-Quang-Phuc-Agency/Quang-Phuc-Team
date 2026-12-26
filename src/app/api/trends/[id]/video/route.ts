import { z } from "zod";
import { fetchTrendVideoFile, getTrendVideo } from "@/features/trends/service";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES, fail, type ErrorCode } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { slugify } from "@/lib/slug";

export const dynamic = "force-dynamic";

function error(code: ErrorCode) {
  return Response.json(fail(code), { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } });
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

/**
 * The video (with sound) of a published Edit CapCut trend (docs/04-architecture.md §3.1.1).
 * Plain GET redirects the player to a fresh source link; `?download=1` sends the MP4 as a file.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return error("UNAUTHENTICATED");
  if (!isAccountActive(session.user) || !can(session.user, "trend:read")) return error("FORBIDDEN");

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return error("NOT_FOUND");
  const download = new URL(request.url).searchParams.get("download") === "1";

  try {
    const video = await getTrendVideo(id);
    if (!video) return error("NOT_FOUND");

    if (!download) {
      return new Response(null, {
        status: 302,
        headers: { Location: video.url, "Cache-Control": "private, max-age=1800" },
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
