import { previewQuerySchema } from "@/features/downloader/schemas";
import { streamPreviewImage } from "@/features/downloader/service";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function jsonError(code: keyof typeof ERROR_CODES, message?: string) {
  return Response.json(
    { ok: false, error: { code, message: message ?? ERROR_CODES[code].message } },
    { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Proxies a single preview thumbnail (e.g. Instagram CDN image) for signed-in members without logging a download. */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return jsonError("UNAUTHENTICATED");
  if (!isAccountActive(session.user)) return jsonError("FORBIDDEN");
  if (!can(session.user, "download:use")) return jsonError("FORBIDDEN");

  const { searchParams } = new URL(request.url);
  const parsed = previewQuerySchema.safeParse({
    url: searchParams.get("url") ?? "",
    kind: searchParams.get("kind") ?? undefined,
    index: searchParams.get("index") ?? undefined,
  });
  if (!parsed.success) return jsonError("VALIDATION_ERROR", "Yêu cầu xem trước không hợp lệ.");

  try {
    const image = await streamPreviewImage({
      input: parsed.data.url,
      kind: parsed.data.kind,
      index: parsed.data.index,
    });
    const headers: Record<string, string> = {
      "Content-Type": image.contentType,
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
    };
    if (image.contentLength) headers["Content-Length"] = image.contentLength;
    return new Response(image.body, { headers });
  } catch (error) {
    if (error instanceof AppError) return jsonError(error.code, error.message);
    console.error("[downloads/preview] unexpected error", error);
    return jsonError("INTERNAL_ERROR");
  }
}
