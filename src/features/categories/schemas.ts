import { z } from "zod";
import { CATEGORY_SCOPES } from "@/lib/categories";

const scopeSchema = z.enum(CATEGORY_SCOPES);
const nameSchema = z.string().trim().min(1, "Hãy nhập tên danh mục.").max(40, "Tên danh mục tối đa 40 ký tự.");

export const categoryScopeInputSchema = z.object({ scope: scopeSchema });
export const categoryCreateSchema = z.object({ scope: scopeSchema, name: nameSchema });
export const categoryRenameSchema = z.object({ id: z.uuid(), name: nameSchema });
export const categoryMoveSchema = z.object({ id: z.uuid(), direction: z.enum(["up", "down"]) });
export const categoryIdInputSchema = z.object({ id: z.uuid() });
