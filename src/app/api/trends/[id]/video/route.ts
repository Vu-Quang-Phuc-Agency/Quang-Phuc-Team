import { z } from "zod";
import { getTrendVideoUrl } from "@/features/trends/service";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES, fail, type ErrorCode } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function error(code: ErrorCode) {
  return Response.json(fail(code), { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Sends the browser to a fresh CapCut preview video for a published trend.
 * CapCut signs video links for a few days, so the link is looked up on demand (docs/04-architecture.md §3.1.1).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return error("UNAUTHENTICATED");
  if (!isAccountActive(session.user) || !can(session.user, "trend:read")) return error("FORBIDDEN");

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return error("NOT_FOUND");

  try {
    const url = await getTrendVideoUrl(id);
    if (!url) return error("NOT_FOUND");
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "private, max-age=1800" },
    });
  } catch (cause) {
    if (cause instanceof AppError) return error(cause.code);
    console.error("[trends] video lookup failed", cause);
    return error("UPSTREAM_ERROR");
  }
}
