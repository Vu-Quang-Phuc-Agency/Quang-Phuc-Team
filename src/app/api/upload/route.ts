import { db } from "@/db";
import { files } from "@/db/schema";
import { isAccountActive, isOnboardingComplete } from "@/lib/account";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { saveUpload, type UploadKind } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES = 210 * 1024 * 1024; // largest allowed file + form overhead
const EARLY_LIMITS: Record<string, number> = {
  avatar: 10 * 1024 * 1024,
  image: 30 * 1024 * 1024,
  video: 200 * 1024 * 1024,
  document: 50 * 1024 * 1024,
};

const CONTENT_WRITE_PERMISSIONS = ["guide:write", "material:write", "article:write", "trend:approve"] as const;

function canUploadContent(user: Parameters<typeof can>[0]): boolean {
  return CONTENT_WRITE_PERMISSIONS.some((permission) => can(user, permission));
}

/** Editors upload content files; every member may upload an avatar image. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 });
  if (!isAccountActive(session.user)) {
    return Response.json({ ok: false, error: { code: "FORBIDDEN" } }, { status: 403 });
  }

  // Without a declared size we cannot bound the body before buffering it in memory.
  const declared = Number(request.headers.get("content-length") ?? "");
  if (!Number.isFinite(declared) || declared <= 0) {
    return Response.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Thiếu kích thước tệp." } },
      { status: 400 },
    );
  }
  if (declared > MAX_REQUEST_BYTES) {
    return Response.json({ ok: false, error: { code: "VALIDATION_ERROR", message: "Tệp quá lớn." } }, { status: 400 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    const purpose = form.get("purpose");
    if (!(file instanceof File)) throw new AppError("VALIDATION_ERROR", "Chưa chọn tệp.");
    const isAvatar = purpose === "avatar";
    if (!isAvatar && !canUploadContent(session.user)) throw new AppError("FORBIDDEN");
    if (!isAvatar && !isOnboardingComplete(session.user)) throw new AppError("FORBIDDEN");

    const purposeLimit = typeof purpose === "string" ? EARLY_LIMITS[purpose] : undefined;
    if (purposeLimit !== undefined && file.size > purposeLimit) {
      const mb = Math.round(purposeLimit / 1024 / 1024);
      throw new AppError("VALIDATION_ERROR", `Tệp quá lớn. Tối đa ${mb} MB cho loại này.`);
    }

    const expected: UploadKind | undefined =
      purpose === "image" || isAvatar ? "image" : purpose === "video" || purpose === "document" ? purpose : undefined;
    const saved = await saveUpload(new Uint8Array(await file.arrayBuffer()), expected);

    const [row] = await db
      .insert(files)
      .values({
        kind: saved.kind,
        mime: saved.mime,
        sizeBytes: saved.sizeBytes,
        storageKey: saved.storageKey,
        originalName: file.name.slice(0, 200),
        uploadedBy: session.user.id,
      })
      .returning({ id: files.id, kind: files.kind, originalName: files.originalName });
    return Response.json({ ok: true, data: row });
  } catch (error) {
    if (error instanceof AppError) {
      return Response.json(
        { ok: false, error: { code: error.code, message: error.message } },
        { status: ERROR_CODES[error.code].status },
      );
    }
    console.error("[upload] unexpected error", error);
    return Response.json({ ok: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 });
  }
}
