import { z } from "zod";
import { getGenerationFileForUser } from "@/features/ai-studio/service";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { getTemporaryVariant } from "@/lib/image-variants";
import { openStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

function jsonError(code: keyof typeof ERROR_CODES, message?: string) {
  return Response.json(
    { ok: false, error: { code, message: message ?? ERROR_CODES[code].message } },
    { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } },
  );
}

function extFromMime(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

/** Serves an AI-generated image from VPS disk to its owner (or an admin). */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return jsonError("UNAUTHENTICATED");
  if (!isAccountActive(session.user)) return jsonError("FORBIDDEN");
  if (!can(session.user, "ai:use")) return jsonError("FORBIDDEN");

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return jsonError("VALIDATION_ERROR", "Mã ảnh không hợp lệ.");
  }

  try {
    const file = await getGenerationFileForUser(session.user, id);
    const params = new URL(request.url).searchParams;
    if (params.get("w") === "480") {
      return new Response(await getTemporaryVariant(file.id, file.storageKey), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, max-age=604800",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const opened = await openStored(file.storageKey, null);
    if (opened.status === 416) return jsonError("NOT_FOUND");

    const download = params.get("download") === "1";
    const headers: Record<string, string> = {
      "Content-Type": file.mime,
      "Content-Length": String(opened.size),
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    };
    if (download) {
      const name = `anh-ai-${file.id.slice(0, 8)}.${extFromMime(file.mime)}`;
      headers["Content-Disposition"] = `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`;
    }
    return new Response(opened.stream, { headers });
  } catch (error) {
    if (error instanceof AppError) return jsonError(error.code, error.message);
    console.error("[ai/images] unexpected error", error);
    return jsonError("INTERNAL_ERROR");
  }
}
