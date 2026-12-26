import { z } from "zod";
import type { Permission } from "@/lib/permissions";

/** 🔒 Content areas with admin-managed categories (docs/01-scope.md §12.1). Client-safe. */
export const CATEGORY_SCOPES = ["guide", "material", "article", "trend"] as const;
export type CategoryScope = (typeof CATEGORY_SCOPES)[number];

export type CategoryOption = { id: string; name: string };

export const UNCATEGORIZED_LABEL = "Chưa phân loại";
export const MAX_CATEGORIES_PER_SCOPE = 30;

/** Filter value meaning "items without a category". */
export const UNCATEGORIZED_FILTER = "none";
/** `"all"`, a category id, or {@link UNCATEGORIZED_FILTER}. */
export type CategoryFilter = string;

export const CATEGORY_SCOPE_LABEL: Record<CategoryScope, string> = {
  guide: "Hướng dẫn Edit",
  material: "Kho tư liệu",
  article: "Mẹo hay & xử lý lỗi",
  trend: "Trend",
};

/** Permission needed to manage the categories of an area: the area's own write permission. */
export const CATEGORY_WRITE_PERMISSION: Record<CategoryScope, Permission> = {
  guide: "guide:write",
  material: "material:write",
  article: "article:write",
  trend: "trend:approve",
};

/** TanStack Query key shared by the manager (which invalidates it) and every feature that lists categories. */
export function categoryQueryKey(scope: CategoryScope) {
  return ["categories", scope] as const;
}

/** Optional category id in forms: empty string from a `<select>` means "Chưa phân loại". */
export const categoryIdSchema = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.uuid("Danh mục không hợp lệ.").nullable(),
);

export function categoryLabel(categories: readonly CategoryOption[], id: string | null | undefined) {
  if (!id) return UNCATEGORIZED_LABEL;
  return categories.find((category) => category.id === id)?.name ?? UNCATEGORIZED_LABEL;
}

/** True when a row's category matches a filter value. Unknown (deleted) ids count as uncategorized. */
export function matchesCategory(
  categories: readonly CategoryOption[],
  categoryId: string | null | undefined,
  filter: CategoryFilter,
) {
  if (filter === "all") return true;
  const known = categoryId ? categories.some((category) => category.id === categoryId) : false;
  if (filter === UNCATEGORIZED_FILTER) return !known;
  return known && categoryId === filter;
}

/** Filter chips for a member/admin list: every category with items (or all of them), then "Chưa phân loại" if used. */
export function categoryFilterOptions(
  categories: readonly CategoryOption[],
  rows: readonly { categoryId: string | null }[],
  { hideEmpty, allLabel = "Tất cả" }: { hideEmpty: boolean; allLabel?: string },
) {
  const counts = new Map<string, number>();
  let uncategorized = 0;
  for (const row of rows) {
    const known = row.categoryId && categories.some((category) => category.id === row.categoryId);
    if (known && row.categoryId) counts.set(row.categoryId, (counts.get(row.categoryId) ?? 0) + 1);
    else uncategorized += 1;
  }
  const options: { value: CategoryFilter; label: string; count: number }[] = [
    { value: "all", label: allLabel, count: rows.length },
  ];
  for (const category of categories) {
    const count = counts.get(category.id) ?? 0;
    if (!hideEmpty || count > 0) options.push({ value: category.id, label: category.name, count });
  }
  if (uncategorized > 0)
    options.push({ value: UNCATEGORIZED_FILTER, label: UNCATEGORIZED_LABEL, count: uncategorized });
  return options;
}
