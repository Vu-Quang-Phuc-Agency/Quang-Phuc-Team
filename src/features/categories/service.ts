import "server-only";
import { and, asc, count, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { articles, contentCategories, guides, materials, trendItems } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { CATEGORY_WRITE_PERMISSION, MAX_CATEGORIES_PER_SCOPE, type CategoryScope } from "@/lib/categories";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { emit } from "@/lib/realtime";

const DUPLICATE_MESSAGE = "Đã có danh mục cùng tên trong mục này.";

export function assertCanManage(user: SessionUser, scope: CategoryScope) {
  if (!can(user, CATEGORY_WRITE_PERMISSION[scope])) throw new AppError("FORBIDDEN");
}

async function findCategory(id: string) {
  const [row] = await db.select().from(contentCategories).where(eq(contentCategories.id, id)).limit(1);
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy danh mục này. Hãy tải lại trang.");
  return row;
}

async function afterChange(actor: SessionUser, action: string, id: string, meta: Record<string, unknown>) {
  await writeAudit({ actorId: actor.id, action, targetType: "category", targetId: id, meta });
  await emit("category.updated", { id: String(meta.scope ?? "") });
}

/** Admin list with how many items use each category. */
export async function listCategoriesWithUsage(scope: CategoryScope) {
  const table = { guide: guides, material: materials, article: articles, trend: trendItems }[scope];
  const [categories, usage] = await Promise.all([
    db
      .select({ id: contentCategories.id, name: contentCategories.name })
      .from(contentCategories)
      .where(eq(contentCategories.scope, scope))
      .orderBy(asc(contentCategories.sortOrder), asc(contentCategories.createdAt)),
    db.select({ id: table.categoryId, total: count() }).from(table).groupBy(table.categoryId),
  ]);
  const totals = new Map(usage.map((row) => [row.id, row.total]));
  return categories.map((category) => ({ ...category, itemCount: totals.get(category.id) ?? 0 }));
}

export async function createCategory(actor: SessionUser, scope: CategoryScope, name: string) {
  assertCanManage(actor, scope);
  const [stats] = await db
    .select({ total: count(), last: max(contentCategories.sortOrder) })
    .from(contentCategories)
    .where(eq(contentCategories.scope, scope));
  if ((stats?.total ?? 0) >= MAX_CATEGORIES_PER_SCOPE) {
    throw new AppError("VALIDATION_ERROR", `Mỗi mục tối đa ${MAX_CATEGORIES_PER_SCOPE} danh mục.`);
  }
  try {
    const [row] = await db
      .insert(contentCategories)
      .values({ scope, name, sortOrder: (stats?.last ?? -1) + 1 })
      .returning({ id: contentCategories.id, name: contentCategories.name });
    if (!row) throw new AppError("INTERNAL_ERROR");
    await afterChange(actor, "category.created", row.id, { scope, name });
    return row;
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", DUPLICATE_MESSAGE, { name: DUPLICATE_MESSAGE });
    throw error;
  }
}

export async function renameCategory(actor: SessionUser, id: string, name: string) {
  const category = await findCategory(id);
  assertCanManage(actor, category.scope);
  if (category.name === name) return { id, name };
  try {
    await db.update(contentCategories).set({ name, updatedAt: new Date() }).where(eq(contentCategories.id, id));
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", DUPLICATE_MESSAGE, { name: DUPLICATE_MESSAGE });
    throw error;
  }
  await afterChange(actor, "category.renamed", id, { scope: category.scope, from: category.name, to: name });
  return { id, name };
}

/** Swaps a category with its neighbour; positions are renumbered 0..n so gaps never build up. */
export async function moveCategory(actor: SessionUser, id: string, direction: "up" | "down") {
  const category = await findCategory(id);
  assertCanManage(actor, category.scope);
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: contentCategories.id })
      .from(contentCategories)
      .where(eq(contentCategories.scope, category.scope))
      .orderBy(asc(contentCategories.sortOrder), asc(contentCategories.createdAt));
    const ids = rows.map((row) => row.id);
    const from = ids.indexOf(id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to] as string, ids[from] as string];
    for (const [index, rowId] of ids.entries()) {
      await tx
        .update(contentCategories)
        .set({ sortOrder: index })
        .where(and(eq(contentCategories.id, rowId), eq(contentCategories.scope, category.scope)));
    }
  });
  await afterChange(actor, "category.moved", id, { scope: category.scope, name: category.name, direction });
  return { id };
}

/** Items in the category fall back to "Chưa phân loại" through the `set null` foreign keys. */
export async function deleteCategory(actor: SessionUser, id: string) {
  const category = await findCategory(id);
  assertCanManage(actor, category.scope);
  await db.delete(contentCategories).where(eq(contentCategories.id, id));
  await afterChange(actor, "category.deleted", id, { scope: category.scope, name: category.name });
  const contentEvent = {
    guide: "guide.updated",
    material: "material.updated",
    article: "article.updated",
    trend: "trend.updated",
  } as const;
  await emit(contentEvent[category.scope], { id: "" });
  return { id };
}
