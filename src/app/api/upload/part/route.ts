import { z } from "zod";
import { isAccountActive, isOnboardingComplete } from "@/lib/account";
import { ERROR_CODES } from "@/lib/errors";
import { canUploadContent } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { MAX_UPLOAD_PARTS, UPLOAD_PART_BYTES } from "@/lib/upload-limits";
import { savePart } from "@/lib/upload-parts";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  id: z.uuid(),
  index: z.coerce
    .number()
    .int()
    .min(0)
    .max(MAX_UPLOAD_PARTS - 1),
});

function jsonError(code: keyof typeof ERROR_CODES, message?: string) {
  return Response.json(
    { ok: false, error: { code, message: message ?? ERROR_CODES[code].message } },
    { status: ERROR_CODES[code].status },
  );
}

/** One part of a large content file; POST /api/upload joins them. Avatars are small and never come here. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return jsonError("UNAUTHENTICATED");
  if (!isAccountActive(session.user) || !isOnboardingComplete(session.user) || !canUploadContent(session.user)) {
    return jsonError("FORBIDDEN");
  }

  const params = new URL(request.url).searchParams;
  const query = querySchema.safeParse({ id: params.get("id"), index: params.get("index") });
  const declared = Number(request.headers.get("content-length") ?? "");
  if (!query.success || !(declared > 0) || declared > UPLOAD_PART_BYTES) {
    return jsonError("VALIDATION_ERROR", "Phần tệp gửi lên không hợp lệ.");
  }
  try {
    const data = new Uint8Array(await request.arrayBuffer());
    if (data.byteLength > UPLOAD_PART_BYTES) return jsonError("VALIDATION_ERROR", "Phần tệp gửi lên không hợp lệ.");
    await savePart(session.user.id, query.data.id, query.data.index, data);
    return Response.json({ ok: true, data: { index: query.data.index } });
  } catch (error) {
    console.error("[upload/part] unexpected error", error);
    return jsonError("INTERNAL_ERROR");
  }
}
