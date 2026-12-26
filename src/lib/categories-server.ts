import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contentCategories } from "@/db/schema";
import type { CategoryOption, CategoryScope } from "@/lib/categories";
import { AppError } from "@/lib/errors";

/** Categories of one content area in admin order. */
export async function listCategories(scope: CategoryScope): Promise<CategoryOption[]> {
  return db
    .select({ id: contentCategories.id, name: contentCategories.name })
    .from(contentCategories)
    .where(eq(contentCategories.scope, scope))
    .orderBy(asc(contentCategories.sortOrder), asc(contentCategories.createdAt));
}

/** Rejects a category id from another area or one that no longer exists. `null` = "Chưa phân loại". */
export async function assertCategory(scope: CategoryScope, id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const [row] = await db
    .select({ id: contentCategories.id })
    .from(contentCategories)
    .where(and(eq(contentCategories.id, id), eq(contentCategories.scope, scope)))
    .limit(1);
  if (!row) throw new AppError("VALIDATION_ERROR", "Danh mục không còn tồn tại. Hãy tải lại trang và chọn lại.");
  return row.id;
}
