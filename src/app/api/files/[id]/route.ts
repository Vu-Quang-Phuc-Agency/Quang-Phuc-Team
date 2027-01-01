import { materialDownloadName } from "@/features/materials/download-name";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES, type ErrorCode } from "@/lib/errors";
import { getFileAccess, type FileAccess } from "@/lib/file-access";
import { isImageWidth } from "@/lib/image-url";
import { getImageVariant } from "@/lib/image-variants";
import { can } from "@/lib/permissions";
import { getMediaSession } from "@/lib/session";
import { openStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A file never changes under the same id, so browsers may keep it for a week. Always private:
// shared caches (Cloudflare) must not store it, every new browser still has to sign in.
const CACHE_CONTROL = "private, max-age=604800";

function error(code: ErrorCode) {
  return Response.json(
    { ok: false, error: { code } },
    { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } },
  );
}

function isContentEditor(user: Parameters<typeof can>[0]): boolean {
  return (
    can(user, "guide:write") || can(user, "material:write") || can(user, "article:write") || can(user, "trend:approve")
  );
}

/** Editors may read anything; members only what published content uses; feedback files stay with their handlers. */
function mayRead(user: Parameters<typeof can>[0], access: FileAccess): boolean {
  if (access.memberCanRead || isContentEditor(user)) return true;
  return access.isFeedback && can(user, "feedback:manage");
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getMediaSession();
    if (!session) return error("UNAUTHENTICATED");
    if (!isAccountActive(session.user)) return error("FORBIDDEN");
    if (!UUID.test(id)) return error("NOT_FOUND");

    const access = await getFileAccess(id);
    if (!access || !mayRead(session.user, access)) return error("NOT_FOUND");
    const { file } = access;

    const search = new URL(request.url).searchParams;
    const wantsDownload = search.has("download");
    const width = Number(search.get("w"));
    const resize = file.kind === "image" && !wantsDownload && isImageWidth(width) ? width : null;

    const etag = resize ? `"${file.id}-${resize}"` : `"${file.id}"`;
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": CACHE_CONTROL } });
    }

    if (resize) {
      try {
        const data = await getImageVariant(file.id, file.storageKey, resize);
        return new Response(data, {
          headers: {
            "Content-Type": "image/webp",
            "Content-Length": String(data.byteLength),
            "Cache-Control": CACHE_CONTROL,
            ETag: etag,
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": "inline",
          },
        });
      } catch (cause) {
        // A picture the resizer cannot read still opens: fall through to the original.
        if (cause instanceof AppError) throw cause;
        console.error("[files] resize failed", file.id, cause);
      }
    }

    const result = await openStored(file.storageKey, request.headers.get("range"));
    // Kho tư liệu images download under a neutral name: the real name is admin-only.
    const downloadName = access.isMaterial ? materialDownloadName(id) : file.originalName;
    const headers: Record<string, string> = {
      "Content-Type": file.mime,
      "Accept-Ranges": "bytes",
      "Cache-Control": CACHE_CONTROL,
      ETag: `"${file.id}"`,
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition":
        file.kind === "document" || wantsDownload
          ? `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`
          : "inline",
    };
    if (result.status === 416) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${result.size}`, ETag: headers.ETag, "Cache-Control": CACHE_CONTROL },
      });
    }
    if (result.status === 206) {
      headers["Content-Range"] = `bytes ${result.start}-${result.end}/${result.size}`;
      headers["Content-Length"] = String(result.end - result.start + 1);
      return new Response(result.stream, { status: 206, headers });
    }
    headers["Content-Length"] = String(result.size);
    return new Response(result.stream, { status: 200, headers });
  } catch (cause) {
    const code = cause instanceof AppError ? cause.code : "INTERNAL_ERROR";
    if (code === "INTERNAL_ERROR") console.error("[files] unexpected error", cause);
    return error(code);
  }
}
