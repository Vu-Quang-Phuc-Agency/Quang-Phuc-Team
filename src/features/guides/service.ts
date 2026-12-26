import "server-only";
import { and, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { files, guides } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { assertCategory } from "@/lib/categories-server";
import { AppError } from "@/lib/errors";
import { emit } from "@/lib/realtime";
import { youtubeId } from "@/lib/video";
import type { GuideInput } from "./schemas";

function pattern(q: string) {
  return `%${q.replace(/[%_\\]/g, "\\$&")}%`;
}

export async function saveGuide(actor: SessionUser, input: GuideInput & { id?: string }) {
  const values = {
    title: input.title as string,
    description: (input.description as string | undefined) ?? "",
    thumbnailFileId: (input.thumbnailFileId as string | null | undefined) ?? null,
    videoKind: input.videoKind,
    videoFileId: input.videoKind === "upload" ? ((input.videoFileId as string | null | undefined) ?? null) : null,
    videoEmbedUrl: input.videoKind === "embed" ? ((input.videoEmbedUrl as string | undefined) ?? null) : null,
    isPinned: Boolean(input.isPinned),
    categoryId: await assertCategory("guide", input.categoryId as string | null | undefined),
    updatedAt: new Date(),
  };

  let id: string;
  if (input.id) {
    const result = await db
      .update(guides)
      .set(values)
      .where(and(eq(guides.id, input.id), isNull(guides.deletedAt)))
      .returning({ id: guides.id });
    if (result.length === 0) throw new AppError("NOT_FOUND");
    id = result[0].id;
  } else {
    const [row] = await db
      .insert(guides)
      .values({ ...values, authorId: actor.id, status: "draft" })
      .returning({ id: guides.id });
    id = row.id;
  }

  await writeAudit({
    actorId: actor.id,
    action: input.id ? "guide.updated" : "guide.created",
    targetType: "guide",
    targetId: id,
  });
  await emit("guide.updated", { id });
  return { id };
}

export async function setGuideStatus(actor: SessionUser, id: string, status: "draft" | "published" | "hidden") {
  const [row] = await db
    .select({ id: guides.id, publishedAt: guides.publishedAt })
    .from(guides)
    .where(and(eq(guides.id, id), isNull(guides.deletedAt)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND");

  await db
    .update(guides)
    .set({
      status,
      publishedAt: status === "published" ? (row.publishedAt ?? new Date()) : row.publishedAt,
      updatedAt: new Date(),
    })
    .where(eq(guides.id, id));

  const action =
    status === "published" ? "guide.published" : status === "hidden" ? "guide.hidden" : "guide.unpublished";
  await writeAudit({ actorId: actor.id, action, targetType: "guide", targetId: id });
  await emit("guide.updated", { id });
  return { id, status };
}

export async function setGuidePinned(actor: SessionUser, id: string, pinned: boolean) {
  const result = await db
    .update(guides)
    .set({ isPinned: pinned, updatedAt: new Date() })
    .where(and(eq(guides.id, id), isNull(guides.deletedAt)))
    .returning({ id: guides.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: pinned ? "guide.pinned" : "guide.unpinned",
    targetType: "guide",
    targetId: id,
  });
  await emit("guide.updated", { id });
  return { id, pinned };
}

export async function deleteGuide(actor: SessionUser, id: string) {
  const result = await db
    .update(guides)
    .set({ deletedAt: new Date(), status: "hidden", updatedAt: new Date() })
    .where(and(eq(guides.id, id), isNull(guides.deletedAt)))
    .returning({ id: guides.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({ actorId: actor.id, action: "guide.deleted", targetType: "guide", targetId: id });
  await emit("guide.updated", { id });
  return { id };
}

async function fileNames(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map<string, string>();
  const rows = await db
    .select({ id: files.id, originalName: files.originalName })
    .from(files)
    .where(inArray(files.id, unique));
  return new Map(rows.map((row) => [row.id, row.originalName]));
}

export async function getGuideForEditor(id: string) {
  const [guide] = await db
    .select()
    .from(guides)
    .where(and(eq(guides.id, id), isNull(guides.deletedAt)))
    .limit(1);
  if (!guide) throw new AppError("NOT_FOUND");
  const names = await fileNames([guide.thumbnailFileId, guide.videoFileId]);
  return {
    guide,
    thumbnailName: guide.thumbnailFileId ? (names.get(guide.thumbnailFileId) ?? null) : null,
    videoName: guide.videoFileId ? (names.get(guide.videoFileId) ?? null) : null,
  };
}

export async function listGuidesForAdmin() {
  return db
    .select({
      id: guides.id,
      title: guides.title,
      status: guides.status,
      isPinned: guides.isPinned,
      categoryId: guides.categoryId,
      videoKind: guides.videoKind,
      thumbnailFileId: guides.thumbnailFileId,
      updatedAt: guides.updatedAt,
      publishedAt: guides.publishedAt,
    })
    .from(guides)
    .where(isNull(guides.deletedAt))
    .orderBy(desc(guides.isPinned), desc(guides.updatedAt));
}

export async function listPublishedGuides(input: { q?: string }) {
  const conditions = [eq(guides.status, "published"), isNull(guides.deletedAt)];
  if (input.q) {
    const p = pattern(input.q);
    conditions.push(or(ilike(guides.title, p), ilike(guides.description, p))!);
  }
  return db
    .select({
      id: guides.id,
      title: guides.title,
      description: guides.description,
      thumbnailFileId: guides.thumbnailFileId,
      videoKind: guides.videoKind,
      isPinned: guides.isPinned,
      categoryId: guides.categoryId,
      publishedAt: guides.publishedAt,
      updatedAt: guides.updatedAt,
    })
    .from(guides)
    .where(and(...conditions))
    .orderBy(desc(guides.isPinned), desc(guides.publishedAt));
}

export async function getPublishedGuide(id: string) {
  const [guide] = await db
    .select()
    .from(guides)
    .where(and(eq(guides.id, id), eq(guides.status, "published"), isNull(guides.deletedAt)))
    .limit(1);
  if (!guide) throw new AppError("NOT_FOUND", "Không tìm thấy video hướng dẫn này.");
  return {
    ...guide,
    youtubeId: guide.videoKind === "embed" && guide.videoEmbedUrl ? youtubeId(guide.videoEmbedUrl) : null,
  };
}
