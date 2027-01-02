import { getMaterialDownload } from "@/features/materials/hd-image";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES, type ErrorCode } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getMediaSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function error(code: ErrorCode) {
  return Response.json(
    { ok: false, error: { code } },
    { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Sharp 9:16 download of a Kho tư liệu picture (docs/04-architecture.md §3.5). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getMediaSession();
    if (!session) return error("UNAUTHENTICATED");
    if (!isAccountActive(session.user)) return error("FORBIDDEN");
    if (!UUID.test(id)) return error("NOT_FOUND");

    const file = await getMaterialDownload(id, can(session.user, "material:write"));
    return new Response(file.data, {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(file.data.byteLength),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, max-age=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (cause) {
    const code = cause instanceof AppError ? cause.code : "INTERNAL_ERROR";
    if (code === "INTERNAL_ERROR") console.error("[materials] download error", cause);
    return error(code);
  }
}
