import { z } from "zod";
import { MAX_SAMPLE_IMAGES } from "@/features/ai-studio/schemas";
import { getMessageImageForUser } from "@/features/ai-studio/service";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { openStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

function jsonError(code: keyof typeof ERROR_CODES, message?: string) {
  return Response.json(
    { ok: false, error: { code, message: message ?? ERROR_CODES[code].message } },
    { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Serves the sample picture a member sent in the AI chat, to that member (or an admin). */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return jsonError("UNAUTHENTICATED");
  if (!isAccountActive(session.user)) return jsonError("FORBIDDEN");
  if (!can(session.user, "ai:use")) return jsonError("FORBIDDEN");

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return jsonError("VALIDATION_ERROR", "Mã tin nhắn không hợp lệ.");

  try {
    const index = Number(new URL(request.url).searchParams.get("i") ?? "0");
    if (!Number.isInteger(index) || index < 0 || index >= MAX_SAMPLE_IMAGES) {
      return jsonError("VALIDATION_ERROR", "Thứ tự ảnh không hợp lệ.");
    }
    const storageKey = await getMessageImageForUser(session.user, id, index);
    const opened = await openStored(storageKey, null);
    if (opened.status === 416) return jsonError("NOT_FOUND");
    return new Response(opened.stream, {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(opened.size),
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AppError) return jsonError(error.code, error.message);
    console.error("[ai/messages/image] unexpected error", error);
    return jsonError("INTERNAL_ERROR");
  }
}
