import "server-only";
import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { articleAttachments, articles, contentCategories, files } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { assertCategory } from "@/lib/categories-server";
import { AppError } from "@/lib/errors";
import { emit } from "@/lib/realtime";
import { slugify } from "@/lib/slug";
import type { ArticleAttachment, ArticleValues } from "./schemas";

function pattern(q: string) {
  return `%${q.replace(/[%_\\]/g, "\\$&")}%`;
}

function parseContentUpdatedAt(value: string | undefined) {
  if (!value) return new Date();
  return new Date(`${value}T00:00:00+07:00`);
}

async function uniqueSlug(title: string) {
  const base = slugify(title, "bai-viet");
  const rows = await db
    .select({ slug: articles.slug })
    .from(articles)
    .where(ilike(articles.slug, `${base}%`));
  const used = new Set(rows.map((row) => row.slug));
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

async function validateAttachments(attachments: ArticleAttachment[]) {
  const ids = [...new Set(attachments.map((attachment) => attachment.fileId))];
  if (ids.length === 0) return;
  const rows = await db.select({ id: files.id }).from(files).where(inArray(files.id, ids));
  const found = new Set(rows.map((row) => row.id));
  for (const id of ids) {
    if (!found.has(id)) throw new AppError("VALIDATION_ERROR", "Tệp đính kèm không tồn tại. Hãy tải lại tệp.");
  }
}

export async function saveArticle(actor: SessionUser, input: ArticleValues) {
  const contentUpdatedAt = parseContentUpdatedAt(input.contentUpdatedAt);
  await validateAttachments(input.attachments);
  const categoryId = await assertCategory("article", input.categoryId);

  if (input.id) {
    const [existing] = await db
      .select({ id: articles.id })
      .from(articles)
      .where(and(eq(articles.id, input.id), isNull(articles.deletedAt)))
      .limit(1);
    if (!existing) throw new AppError("NOT_FOUND");

    await db.transaction(async (tx) => {
      await tx
        .update(articles)
        .set({
          title: input.title,
          summary: input.summary ?? "",
          body: input.body,
          categoryId,
          source: input.source ?? "",
          contentUpdatedAt,
          coverFileId: input.coverFileId ?? null,
          isPinned: input.isPinned ?? false,
          updatedAt: new Date(),
        })
        .where(eq(articles.id, input.id!));
      await tx.delete(articleAttachments).where(eq(articleAttachments.articleId, input.id!));
      if (input.attachments.length > 0) {
        await tx.insert(articleAttachments).values(
          input.attachments.map((attachment) => ({
            articleId: input.id!,
            fileId: attachment.fileId,
            label: attachment.name,
          })),
        );
      }
    });
    await writeAudit({ actorId: actor.id, action: "article.updated", targetType: "article", targetId: input.id });
    await emit("article.updated", { id: input.id });
    return { id: input.id };
  }

  const slug = await uniqueSlug(input.title);
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(articles)
      .values({
        slug,
        title: input.title,
        summary: input.summary ?? "",
        body: input.body,
        categoryId,
        source: input.source ?? "",
        contentUpdatedAt,
        coverFileId: input.coverFileId ?? null,
        isPinned: input.isPinned ?? false,
        authorId: actor.id,
      })
      .returning({ id: articles.id });
    if (input.attachments.length > 0) {
      await tx.insert(articleAttachments).values(
        input.attachments.map((attachment) => ({
          articleId: row.id,
          fileId: attachment.fileId,
          label: attachment.name,
        })),
      );
    }
    return row;
  });
  await writeAudit({
    actorId: actor.id,
    action: "article.created",
    targetType: "article",
    targetId: created.id,
    meta: { categoryId },
  });
  await emit("article.updated", { id: created.id });
  return { id: created.id };
}

export async function setArticleStatus(actor: SessionUser, id: string, status: "draft" | "published" | "hidden") {
  const [row] = await db
    .select({ publishedAt: articles.publishedAt })
    .from(articles)
    .where(and(eq(articles.id, id), isNull(articles.deletedAt)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND");
  await db
    .update(articles)
    .set({
      status,
      publishedAt: status === "published" ? (row.publishedAt ?? new Date()) : row.publishedAt,
      updatedAt: new Date(),
    })
    .where(eq(articles.id, id));
  const action =
    status === "published" ? "article.published" : status === "hidden" ? "article.hidden" : "article.unpublished";
  await writeAudit({ actorId: actor.id, action, targetType: "article", targetId: id });
  await emit("article.updated", { id });
  return { id, status };
}

export async function setArticlePinned(actor: SessionUser, id: string, pinned: boolean) {
  const result = await db
    .update(articles)
    .set({ isPinned: pinned, updatedAt: new Date() })
    .where(and(eq(articles.id, id), isNull(articles.deletedAt)))
    .returning({ id: articles.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: pinned ? "article.pinned" : "article.unpinned",
    targetType: "article",
    targetId: id,
  });
  await emit("article.updated", { id });
  return { id, pinned };
}

export async function deleteArticle(actor: SessionUser, id: string) {
  const result = await db
    .update(articles)
    .set({ deletedAt: new Date(), status: "hidden", updatedAt: new Date() })
    .where(and(eq(articles.id, id), isNull(articles.deletedAt)))
    .returning({ id: articles.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({ actorId: actor.id, action: "article.deleted", targetType: "article", targetId: id });
  await emit("article.updated", { id });
  return { id };
}

export async function getArticleForEditor(id: string) {
  const [article] = await db
    .select()
    .from(articles)
    .where(and(eq(articles.id, id), isNull(articles.deletedAt)))
    .limit(1);
  if (!article) throw new AppError("NOT_FOUND");
  const attachments = await db
    .select({
      fileId: articleAttachments.fileId,
      name: articleAttachments.label,
      sizeBytes: files.sizeBytes,
      kind: files.kind,
    })
    .from(articleAttachments)
    .innerJoin(files, eq(files.id, articleAttachments.fileId))
    .where(eq(articleAttachments.articleId, id));
  let coverName: string | null = null;
  if (article.coverFileId) {
    const [cover] = await db
      .select({ originalName: files.originalName })
      .from(files)
      .where(eq(files.id, article.coverFileId))
      .limit(1);
    coverName = cover?.originalName ?? null;
  }
  return { article, attachments, coverName };
}

export async function listArticlesForAdmin() {
  return db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      categoryId: articles.categoryId,
      status: articles.status,
      isPinned: articles.isPinned,
      coverFileId: articles.coverFileId,
      contentUpdatedAt: articles.contentUpdatedAt,
      updatedAt: articles.updatedAt,
    })
    .from(articles)
    .where(isNull(articles.deletedAt))
    .orderBy(desc(articles.isPinned), desc(articles.updatedAt));
}

export async function listPublishedArticles(input: { q?: string }) {
  const conditions = [eq(articles.status, "published"), isNull(articles.deletedAt)];
  if (input.q) {
    const p = pattern(input.q);
    conditions.push(or(ilike(articles.title, p), ilike(articles.summary, p), ilike(articles.body, p))!);
  }
  return db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      categoryId: articles.categoryId,
      coverFileId: articles.coverFileId,
      isPinned: articles.isPinned,
      contentUpdatedAt: articles.contentUpdatedAt,
      publishedAt: articles.publishedAt,
      attachmentCount: sql<number>`(select count(*)::int from ${articleAttachments} where ${articleAttachments.articleId} = ${articles.id})`,
    })
    .from(articles)
    .where(and(...conditions))
    .orderBy(desc(articles.isPinned), desc(articles.publishedAt));
}

export async function getPublishedArticleBySlug(slug: string) {
  const [article] = await db
    .select()
    .from(articles)
    .where(and(eq(articles.slug, slug), eq(articles.status, "published"), isNull(articles.deletedAt)))
    .limit(1);
  if (!article) throw new AppError("NOT_FOUND", "Không tìm thấy bài viết này.");
  const attachments = await db
    .select({
      fileId: articleAttachments.fileId,
      name: articleAttachments.label,
      sizeBytes: files.sizeBytes,
      kind: files.kind,
    })
    .from(articleAttachments)
    .innerJoin(files, eq(files.id, articleAttachments.fileId))
    .where(eq(articleAttachments.articleId, article.id));
  const [category] = article.categoryId
    ? await db
        .select({ name: contentCategories.name })
        .from(contentCategories)
        .where(eq(contentCategories.id, article.categoryId))
        .limit(1)
    : [];
  return { article, attachments, categoryName: category?.name ?? null };
}
