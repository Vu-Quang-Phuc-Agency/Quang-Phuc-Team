import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { files, materials, savedMaterials } from "@/db/schema";
import { buildZip, type ZipEntry } from "@/features/downloader/zip";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { assertCategory } from "@/lib/categories-server";
import { AppError } from "@/lib/errors";
import { emit } from "@/lib/realtime";
import { getPinterestSources } from "@/lib/settings";
import { readStored } from "@/lib/storage";
import { PINTEREST_IMPORT_LIMIT, resolvePinterestFeed, type PinterestImage } from "./pinterest";
import type { MaterialUploadItem } from "./schemas";

export async function createMaterials(actor: SessionUser, items: MaterialUploadItem[], publishNow: boolean) {
  const sourceKeys = [...new Set(items.flatMap((item) => (item.sourceKey ? [item.sourceKey] : [])))];
  const existingKeys = new Set<string>();
  if (sourceKeys.length > 0) {
    const rows = await db
      .select({ sourceKey: materials.sourceKey })
      .from(materials)
      .where(inArray(materials.sourceKey, sourceKeys));
    for (const row of rows) if (row.sourceKey) existingKeys.add(row.sourceKey);
  }
  const newItems = items.filter((item) => !item.sourceKey || !existingKeys.has(item.sourceKey));
  const skipped = items.length - newItems.length;
  if (newItems.length === 0) return { ids: [], count: 0, skipped };

  const fileIds = [...new Set(newItems.flatMap((item) => [item.originalFileId, item.processedFileId]))];
  const rows = await db.select({ id: files.id, kind: files.kind }).from(files).where(inArray(files.id, fileIds));
  const kinds = new Map(rows.map((row) => [row.id, row.kind]));
  for (const item of newItems) {
    if (kinds.get(item.originalFileId) !== "image" || kinds.get(item.processedFileId) !== "image") {
      throw new AppError("VALIDATION_ERROR", "Tư liệu phải là ảnh đã được xử lý.");
    }
  }

  for (const categoryId of new Set(newItems.map((item) => item.categoryId)))
    await assertCategory("material", categoryId);

  const now = new Date();
  const inserted = await db
    .insert(materials)
    .values(
      newItems.map((item) => ({
        title: item.title,
        description: item.description ?? "",
        categoryId: item.categoryId,
        originalFileId: item.originalFileId,
        processedFileId: item.processedFileId,
        fitMode: item.fitMode,
        cropPosition: item.cropPosition,
        originalWidth: item.originalWidth,
        originalHeight: item.originalHeight,
        processedWidth: item.processedWidth,
        processedHeight: item.processedHeight,
        sourceKey: item.sourceKey ?? null,
        status: publishNow ? ("published" as const) : ("draft" as const),
        publishedAt: publishNow ? now : null,
        uploadedBy: actor.id,
      })),
    )
    .returning({ id: materials.id });

  await writeAudit({
    actorId: actor.id,
    action: "material.created",
    targetType: "material",
    targetId: inserted[0]?.id ?? "",
    meta: { count: inserted.length, skipped, published: publishNow },
  });
  await emit("material.updated", { id: inserted[0]?.id ?? "" });
  return { ids: inserted.map((row) => row.id), count: inserted.length, skipped };
}

export async function updateMaterial(actor: SessionUser, id: string, title: string, description: string) {
  const result = await db
    .update(materials)
    .set({ title, description, updatedAt: new Date() })
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .returning({ id: materials.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({ actorId: actor.id, action: "material.updated", targetType: "material", targetId: id });
  await emit("material.updated", { id });
  return { id };
}

export async function setMaterialStatus(actor: SessionUser, id: string, status: "draft" | "published" | "hidden") {
  const [row] = await db
    .select({ publishedAt: materials.publishedAt })
    .from(materials)
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND");
  await db
    .update(materials)
    .set({
      status,
      publishedAt: status === "published" ? (row.publishedAt ?? new Date()) : row.publishedAt,
      updatedAt: new Date(),
    })
    .where(eq(materials.id, id));
  const action =
    status === "published" ? "material.published" : status === "hidden" ? "material.hidden" : "material.unpublished";
  await writeAudit({ actorId: actor.id, action, targetType: "material", targetId: id });
  await emit("material.updated", { id });
  return { id, status };
}

/** Moves one or many materials to a category; only rows that actually change are logged. */
export async function setMaterialsCategory(actor: SessionUser, ids: string[], categoryId: string | null) {
  const uniqueIds = [...new Set(ids)];
  await assertCategory("material", categoryId);
  const changed = await db
    .update(materials)
    .set({ categoryId, updatedAt: new Date() })
    .where(
      and(
        inArray(materials.id, uniqueIds),
        isNull(materials.deletedAt),
        sql`${materials.categoryId} is distinct from ${categoryId}`,
      ),
    )
    .returning({ id: materials.id });
  if (changed.length > 0) {
    await writeAudit({
      actorId: actor.id,
      action: "material.category_changed",
      targetType: "material",
      targetId: changed[0]?.id ?? "",
      meta: { categoryId, count: changed.length, ids: changed.map((row) => row.id) },
    });
    await emit("material.updated", { id: changed[0]?.id ?? "" });
  }
  return { count: changed.length, categoryId };
}

export async function setMaterialPinned(actor: SessionUser, id: string, pinned: boolean) {
  const result = await db
    .update(materials)
    .set({ isPinned: pinned, updatedAt: new Date() })
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .returning({ id: materials.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: pinned ? "material.pinned" : "material.unpinned",
    targetType: "material",
    targetId: id,
  });
  await emit("material.updated", { id });
  return { id, pinned };
}

export async function deleteMaterial(actor: SessionUser, id: string) {
  const result = await db
    .update(materials)
    .set({ deletedAt: new Date(), status: "hidden", updatedAt: new Date() })
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .returning({ id: materials.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({ actorId: actor.id, action: "material.deleted", targetType: "material", targetId: id });
  await emit("material.updated", { id });
  return { id };
}

export async function getMaterialForEditor(id: string) {
  const [material] = await db
    .select()
    .from(materials)
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .limit(1);
  if (!material) throw new AppError("NOT_FOUND");
  const rows = await db
    .select({ id: files.id, originalName: files.originalName })
    .from(files)
    .where(inArray(files.id, [material.originalFileId, material.processedFileId]));
  const names = new Map(rows.map((row) => [row.id, row.originalName]));
  return {
    material,
    originalName: names.get(material.originalFileId) ?? null,
    processedName: names.get(material.processedFileId) ?? null,
  };
}

export async function listMaterialsForAdmin() {
  return db
    .select({
      id: materials.id,
      title: materials.title,
      status: materials.status,
      categoryId: materials.categoryId,
      isPinned: materials.isPinned,
      processedFileId: materials.processedFileId,
      fitMode: materials.fitMode,
      updatedAt: materials.updatedAt,
      publishedAt: materials.publishedAt,
    })
    .from(materials)
    .where(isNull(materials.deletedAt))
    .orderBy(desc(materials.isPinned), desc(materials.updatedAt));
}

/** Member view: never includes title or description. */
const memberMaterialFields = {
  id: materials.id,
  categoryId: materials.categoryId,
  processedFileId: materials.processedFileId,
  fitMode: materials.fitMode,
  isPinned: materials.isPinned,
  publishedAt: materials.publishedAt,
  updatedAt: materials.updatedAt,
  favoriteUserId: savedMaterials.userId,
};

function toMemberMaterial<T extends { favoriteUserId: string | null }>(row: T) {
  const { favoriteUserId, ...rest } = row;
  return { ...rest, isFavorite: favoriteUserId !== null };
}

export async function listPublishedMaterials(actor: SessionUser) {
  const rows = await db
    .select(memberMaterialFields)
    .from(materials)
    .leftJoin(savedMaterials, and(eq(savedMaterials.materialId, materials.id), eq(savedMaterials.userId, actor.id)))
    .where(and(eq(materials.status, "published"), isNull(materials.deletedAt)))
    // Newest first; the page lifts pinned images into their own row (docs/01-scope.md §12.2).
    .orderBy(desc(materials.publishedAt), desc(materials.id));
  return rows.map(toMemberMaterial);
}

export async function listFavoriteMaterials(actor: SessionUser) {
  const rows = await db
    .select({
      id: materials.id,
      categoryId: materials.categoryId,
      processedFileId: materials.processedFileId,
      fitMode: materials.fitMode,
      isPinned: materials.isPinned,
      publishedAt: materials.publishedAt,
      updatedAt: materials.updatedAt,
      savedAt: savedMaterials.createdAt,
    })
    .from(savedMaterials)
    .innerJoin(materials, eq(materials.id, savedMaterials.materialId))
    .where(and(eq(savedMaterials.userId, actor.id), eq(materials.status, "published"), isNull(materials.deletedAt)))
    .orderBy(desc(savedMaterials.createdAt));
  return rows.map((row) => ({ ...row, isFavorite: true }));
}

export async function setMaterialFavorite(actor: SessionUser, id: string, favorite: boolean) {
  const [material] = await db
    .select({ id: materials.id })
    .from(materials)
    .where(and(eq(materials.id, id), eq(materials.status, "published"), isNull(materials.deletedAt)))
    .limit(1);
  if (!material) throw new AppError("NOT_FOUND", "Không tìm thấy ảnh tư liệu này.");
  if (favorite) {
    await db.insert(savedMaterials).values({ userId: actor.id, materialId: id }).onConflictDoNothing();
  } else {
    await db.delete(savedMaterials).where(and(eq(savedMaterials.userId, actor.id), eq(savedMaterials.materialId, id)));
  }
  return { id, favorite };
}

export async function getPinterestImportCandidates() {
  const sources = await getPinterestSources();
  if (sources.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Chưa cấu hình nguồn Pinterest trong Cài đặt.");
  }

  const merged = new Map<string, PinterestImage>();
  const failedSources: { sourceUrl: string; message: string }[] = [];
  let truncated = false;

  for (const sourceUrl of sources) {
    try {
      const feed = await resolvePinterestFeed(sourceUrl);
      truncated ||= feed.truncated;
      for (const image of feed.images) {
        if (!merged.has(image.sourceKey)) merged.set(image.sourceKey, image);
      }
    } catch (error) {
      failedSources.push({
        sourceUrl,
        message: error instanceof AppError ? error.message : "Không lấy được nguồn Pinterest này.",
      });
    }
  }

  const allImages = [...merged.values()];
  if (allImages.length === 0 && failedSources.length === sources.length) {
    throw new AppError(
      "UPSTREAM_ERROR",
      `Không lấy được nguồn Pinterest nào. ${failedSources[0]?.message ?? ""}`.trim(),
    );
  }

  const keys = allImages.map((image) => image.sourceKey);
  const existing = new Set<string>();
  if (keys.length > 0) {
    const rows = await db
      .select({ sourceKey: materials.sourceKey })
      .from(materials)
      .where(inArray(materials.sourceKey, keys));
    for (const row of rows) if (row.sourceKey) existing.add(row.sourceKey);
  }
  const unimported = allImages.filter((image) => !existing.has(image.sourceKey));
  const images = unimported.slice(0, PINTEREST_IMPORT_LIMIT);
  return {
    sourceCount: sources.length,
    failedSources,
    images,
    skipped: allImages.length - unimported.length,
    remaining: unimported.length - images.length,
    total: allImages.length,
    truncated,
  };
}

const ARCHIVE_MAX_ITEMS = 100;
const ARCHIVE_MAX_BYTES = 150 * 1024 * 1024;

function archiveEntryName(title: string, index: number, mime: string): string {
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const base =
    title
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "tu-lieu";
  return `${base}-${String(index + 1).padStart(2, "0")}.${ext}`;
}

/** Packs the processed images of the given materials into one ZIP, preserving list order. */
export async function buildMaterialsArchive(ids: string[]) {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) throw new AppError("VALIDATION_ERROR", "Hãy chọn ít nhất một ảnh.");
  if (uniqueIds.length > ARCHIVE_MAX_ITEMS) {
    throw new AppError("VALIDATION_ERROR", `Mỗi lần tải tối đa ${ARCHIVE_MAX_ITEMS} ảnh.`);
  }

  const rows = await db
    .select({
      id: materials.id,
      title: materials.title,
      storageKey: files.storageKey,
      mime: files.mime,
    })
    .from(materials)
    .innerJoin(files, eq(files.id, materials.processedFileId))
    .where(and(inArray(materials.id, uniqueIds), isNull(materials.deletedAt)));
  const byId = new Map(rows.map((row) => [row.id, row]));

  const entries: ZipEntry[] = [];
  let totalBytes = 0;
  for (const [index, id] of uniqueIds.entries()) {
    const row = byId.get(id);
    if (!row) continue;
    const data = await readStored(row.storageKey);
    totalBytes += data.byteLength;
    if (totalBytes > ARCHIVE_MAX_BYTES) {
      throw new AppError("VALIDATION_ERROR", "Tổng dung lượng ảnh quá lớn. Hãy tải theo nhóm nhỏ hơn.");
    }
    entries.push({ name: archiveEntryName(row.title, index, row.mime), data });
  }
  if (entries.length === 0) throw new AppError("NOT_FOUND", "Không tìm thấy ảnh nào để tải.");

  return { body: buildZip(entries), count: entries.length };
}

export async function getPublishedMaterial(actor: SessionUser, id: string) {
  const [row] = await db
    .select({
      ...memberMaterialFields,
      processedWidth: materials.processedWidth,
      processedHeight: materials.processedHeight,
    })
    .from(materials)
    .leftJoin(savedMaterials, and(eq(savedMaterials.materialId, materials.id), eq(savedMaterials.userId, actor.id)))
    .where(and(eq(materials.id, id), eq(materials.status, "published"), isNull(materials.deletedAt)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy ảnh tư liệu này.");
  return toMemberMaterial(row);
}
