import { buildMaterialsArchive } from "@/features/materials/service";
import { materialArchiveSchema } from "@/features/materials/schemas";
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

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return jsonError("UNAUTHENTICATED");
  if (!isAccountActive(session.user)) return jsonError("FORBIDDEN");
  if (!can(session.user, "material:write")) return jsonError("FORBIDDEN");

  const idsParam = new URL(request.url).searchParams.get("ids") ?? "";
  const parsed = materialArchiveSchema.safeParse({ ids: idsParam.split(",").filter(Boolean) });
  if (!parsed.success) return jsonError("VALIDATION_ERROR", "Danh sách ảnh không hợp lệ.");

  try {
    const archive = await buildMaterialsArchive(parsed.data.ids);
    const date = new Date().toISOString().slice(0, 10);
    return new Response(archive.body as BodyInit, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="tu-lieu-9x16-${date}.zip"`,
        "Content-Length": String(archive.body.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AppError) return jsonError(error.code, error.message);
    console.error("[materials] archive error", error);
    return jsonError("INTERNAL_ERROR");
  }
}
