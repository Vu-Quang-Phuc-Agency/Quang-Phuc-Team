import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  articleAttachments,
  articles,
  feedbackSubmissions,
  files,
  guides,
  materials,
  skillAttachments,
  skills,
  skillSteps,
  users,
} from "@/db/schema";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { materialDownloadName } from "@/features/materials/download-name";
import { computeLevelStatus } from "@/lib/levels";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { openStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A member may read a file when it is someone's avatar, or when a published skill uses it
 * and the level containing that skill is unlocked. Editors may read anything.
 */
async function memberCanRead(fileId: string, userId: string): Promise<boolean> {
  const [avatar] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.image, `/api/files/${fileId}`))
    .limit(1);
  if (avatar) return true;

  const { levels } = await computeLevelStatus(userId);
  const unlockedIds = levels.filter((level) => level.unlocked).map((level) => level.id);

  const [match] = await db
    .select({ id: skills.id })
    .from(skills)
    .where(
      and(
        eq(skills.status, "published"),
        isNull(skills.deletedAt),
        or(isNull(skills.levelId), inArray(skills.levelId, unlockedIds)),
        or(
          eq(skills.coverFileId, fileId),
          eq(skills.videoFileId, fileId),
          sql`exists (select 1 from ${skillSteps} where ${skillSteps.skillId} = ${skills.id} and ${skillSteps.mediaFileId} = ${fileId})`,
          sql`exists (select 1 from ${skillAttachments} where ${skillAttachments.skillId} = ${skills.id} and ${skillAttachments.fileId} = ${fileId})`,
        ),
      ),
    )
    .limit(1);
  if (match) return true;

  const [guideMatch] = await db
    .select({ id: guides.id })
    .from(guides)
    .where(
      and(
        eq(guides.status, "published"),
        isNull(guides.deletedAt),
        or(eq(guides.thumbnailFileId, fileId), eq(guides.videoFileId, fileId)),
      ),
    )
    .limit(1);
  if (guideMatch) return true;

  const [materialMatch] = await db
    .select({ id: materials.id })
    .from(materials)
    .where(and(eq(materials.status, "published"), isNull(materials.deletedAt), eq(materials.processedFileId, fileId)))
    .limit(1);
  if (materialMatch) return true;

  const [articleMatch] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(
      and(
        eq(articles.status, "published"),
        isNull(articles.deletedAt),
        or(
          eq(articles.coverFileId, fileId),
          sql`exists (select 1 from ${articleAttachments} where ${articleAttachments.articleId} = ${articles.id} and ${articleAttachments.fileId} = ${fileId})`,
        ),
      ),
    )
    .limit(1);
  return Boolean(articleMatch);
}

function isContentEditor(user: Parameters<typeof can>[0]): boolean {
  return (
    can(user, "skill:write") || can(user, "guide:write") || can(user, "material:write") || can(user, "article:write")
  );
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session) return Response.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 });
    if (!isAccountActive(session.user)) {
      return Response.json({ ok: false, error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    if (!UUID.test(id)) return Response.json({ ok: false, error: { code: "NOT_FOUND" } }, { status: 404 });

    const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1);
    if (!file) return Response.json({ ok: false, error: { code: "NOT_FOUND" } }, { status: 404 });

    const [feedbackAttachment] = await db
      .select({ id: feedbackSubmissions.id })
      .from(feedbackSubmissions)
      .where(eq(feedbackSubmissions.attachmentId, id))
      .limit(1);
    const allowed =
      isContentEditor(session.user) ||
      can(session.user, "feedback:manage") ||
      Boolean(feedbackAttachment) ||
      (await memberCanRead(id, session.user.id));
    if (!allowed) return Response.json({ ok: false, error: { code: "NOT_FOUND" } }, { status: 404 });

    // Processed Kho tư liệu images download under a neutral name: the real name is admin-only.
    let downloadName = file.originalName;
    const [materialFile] = await db
      .select({ id: materials.id })
      .from(materials)
      .where(eq(materials.processedFileId, id))
      .limit(1);
    if (materialFile) downloadName = materialDownloadName(id);

    const etag = `"${file.id}"`;
    const cacheControl = "private, max-age=3600";
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": cacheControl } });
    }

    const range = request.headers.get("range");
    const result = await openStored(file.storageKey, range);
    const wantsDownload = new URL(request.url).searchParams.has("download");
    const headers: Record<string, string> = {
      "Content-Type": file.mime,
      "Accept-Ranges": "bytes",
      "Cache-Control": cacheControl,
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition":
        file.kind === "document" || wantsDownload
          ? `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`
          : "inline",
    };
    if (result.status === 416) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${result.size}`, ETag: etag, "Cache-Control": cacheControl },
      });
    }
    if (result.status === 206) {
      headers["Content-Range"] = `bytes ${result.start}-${result.end}/${result.size}`;
      headers["Content-Length"] = String(result.end - result.start + 1);
      return new Response(result.stream, { status: 206, headers });
    }
    headers["Content-Length"] = String(result.size);
    return new Response(result.stream, { status: 200, headers });
  } catch (error) {
    const code = error instanceof AppError ? error.code : "INTERNAL_ERROR";
    if (code === "INTERNAL_ERROR") console.error("[files] unexpected error", error);
    return Response.json({ ok: false, error: { code } }, { status: ERROR_CODES[code].status });
  }
}
