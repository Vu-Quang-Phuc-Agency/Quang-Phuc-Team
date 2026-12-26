"use server";
import { action } from "@/lib/action";
import {
  categoryCreateSchema,
  categoryIdInputSchema,
  categoryMoveSchema,
  categoryRenameSchema,
  categoryScopeInputSchema,
} from "./schemas";
import {
  assertCanManage,
  createCategory,
  deleteCategory,
  listCategoriesWithUsage,
  moveCategory,
  renameCategory,
} from "./service";

// Permission depends on the content area, so each handler checks it (CATEGORY_WRITE_PERMISSION).
export const listManagedCategoriesAction = action({
  schema: categoryScopeInputSchema,
  handler: async (input, { user }) => {
    assertCanManage(user, input.scope);
    return listCategoriesWithUsage(input.scope);
  },
});

export const createCategoryAction = action({
  schema: categoryCreateSchema,
  handler: (input, { user }) => createCategory(user, input.scope, input.name),
});

export const renameCategoryAction = action({
  schema: categoryRenameSchema,
  handler: (input, { user }) => renameCategory(user, input.id, input.name),
});

export const moveCategoryAction = action({
  schema: categoryMoveSchema,
  handler: (input, { user }) => moveCategory(user, input.id, input.direction),
});

export const deleteCategoryAction = action({
  schema: categoryIdInputSchema,
  handler: (input, { user }) => deleteCategory(user, input.id),
});
