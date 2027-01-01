import { z } from "zod";
import { getTrendCover } from "@/features/trends/video";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES, fail, type ErrorCode } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getMediaSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function error(code: ErrorCode) {
  return Response.json(fail(code), { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } });
}

/** Our own copy of a trend's cover, because TikTok's picture links expire (docs/04-architecture.md §3.1.1). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getMediaSession();
  if (!session) return error("UNAUTHENTICATED");
  if (!isAccountActive(session.user) || !can(session.user, "trend:read")) return error("FORBIDDEN");

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return error("NOT_FOUND");
  try {
    const data = await getTrendCover(id, can(session.user, "trend:approve"));
    return new Response(data, {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(data.byteLength),
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (cause) {
    if (cause instanceof AppError) return error(cause.code);
    console.error("[trends] cover failed", cause);
    return error("INTERNAL_ERROR");
  }
}
