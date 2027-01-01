import { and, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { files } from "@/db/schema";
import { AppError, ERROR_CODES, fail, ok, type Result } from "@/lib/errors";
import { getThongtinFormSettings } from "@/lib/form-settings";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";
import { detectFile, saveUpload } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;
/** For everybody without an account together: pictures go to the database, and a full one stops the whole web. */
const MAX_ANONYMOUS_BYTES_PER_DAY = 50 * 1024 * 1024;

async function anonymousBytesToday(): Promise<number> {
  const [row] = await db
    .select({ bytes: sql<number>`coalesce(sum(${files.sizeBytes}), 0)::float8` })
    .from(files)
    .where(and(isNull(files.uploadedBy), gt(files.createdAt, new Date(Date.now() - 86_400_000))));
  return row?.bytes ?? 0;
}

function json(body: Result<unknown>, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  try {
    const ip = await getClientIp();
    const limited = consumeRateLimit(`feedback-upload:${ip}`, 8, 30 * 60 * 1000);
    if (!limited.allowed) return json(fail("RATE_LIMITED", "Bạn tải tệp quá nhiều lần. Hãy thử lại sau."), 429);

    const settings = await getThongtinFormSettings();
    if (!settings.feedbackEnabled) return json(fail("FORBIDDEN", "Biểu mẫu góp ý đang tạm đóng."), 403);

    const length = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(length) && length > MAX_BYTES + 1024 * 1024) {
      return json(fail("VALIDATION_ERROR", "Tệp đính kèm tối đa 10 MB."), 400);
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json(fail("VALIDATION_ERROR", "Hãy chọn tệp đính kèm."), 400);
    const buffer = new Uint8Array(await file.arrayBuffer());
    if (buffer.byteLength === 0) return json(fail("VALIDATION_ERROR", "Tệp đính kèm đang trống."), 400);
    if (buffer.byteLength > MAX_BYTES) return json(fail("VALIDATION_ERROR", "Tệp đính kèm tối đa 10 MB."), 400);

    if (detectFile(buffer)?.kind === "video") {
      return json(fail("VALIDATION_ERROR", "Góp ý chỉ nhận ảnh, PDF hoặc tệp ZIP."), 400);
    }
    if ((await anonymousBytesToday()) + buffer.byteLength > MAX_ANONYMOUS_BYTES_PER_DAY) {
      return json(
        fail("RATE_LIMITED", "Hôm nay web đã nhận đủ tệp đính kèm. Bạn vẫn gửi được góp ý không kèm tệp."),
        429,
      );
    }
    const saved = await saveUpload(buffer);

    const originalName = (file.name || "tep-dinh-kem").slice(0, 200);
    const [row] = await db
      .insert(files)
      .values({
        storageKey: saved.storageKey,
        kind: saved.kind,
        mime: saved.mime,
        sizeBytes: saved.sizeBytes,
        originalName,
      })
      .returning({ id: files.id, kind: files.kind, originalName: files.originalName });

    return json(ok(row));
  } catch (error) {
    if (error instanceof AppError) return json(fail(error.code, error.message), ERROR_CODES[error.code].status);
    console.error("[feedback-upload] unexpected error", error);
    return json(fail("INTERNAL_ERROR"), ERROR_CODES.INTERNAL_ERROR.status);
  }
}
