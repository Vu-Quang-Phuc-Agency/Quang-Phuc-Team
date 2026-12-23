import { z } from "zod";

export const MATERIAL_FIT_LABEL = {
  crop: "Crop — cắt lấp đầy khung",
  fit: "Fit — giữ toàn bộ ảnh, không thêm nền",
} as const;

export const MATERIAL_STATUS_LABEL = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
} as const;

export const MATERIAL_CATEGORIES = ["person", "scenery"] as const;
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export const MATERIAL_CATEGORY_LABEL: Record<MaterialCategory, string> = {
  person: "Ảnh người",
  scenery: "Ảnh cảnh",
};

/** URL value of the member library filter (`/materials?loai=...`). */
export const MATERIAL_CATEGORY_PARAM: Record<MaterialCategory, string> = { person: "nguoi", scenery: "canh" };

export type MaterialCategoryFilter = "all" | MaterialCategory;

export function categoryFilterFromParam(value: string | null | undefined): MaterialCategoryFilter {
  if (value === MATERIAL_CATEGORY_PARAM.person) return "person";
  if (value === MATERIAL_CATEGORY_PARAM.scenery) return "scenery";
  return "all";
}

const materialCategorySchema = z.enum(MATERIAL_CATEGORIES, { error: "Hãy chọn loại ảnh." });

export const materialUploadItemSchema = z.object({
  title: z.string().trim().min(1, "Hãy nhập tên ảnh.").max(160, "Tên ảnh tối đa 160 ký tự."),
  description: z.string().trim().max(1000, "Mô tả tối đa 1000 ký tự.").default(""),
  originalFileId: z.uuid(),
  processedFileId: z.uuid(),
  category: materialCategorySchema,
  fitMode: z.enum(["crop", "fit"]),
  cropPosition: z.coerce.number().int().min(0).max(100).default(50),
  originalWidth: z.coerce.number().int().min(0).max(20000).default(0),
  originalHeight: z.coerce.number().int().min(0).max(20000).default(0),
  processedWidth: z.coerce.number().int().min(0).max(20000).default(1080),
  processedHeight: z.coerce.number().int().min(0).max(20000).default(1920),
  sourceKey: z.string().trim().max(120).optional(),
});
export type MaterialUploadItem = z.output<typeof materialUploadItemSchema>;

export const createMaterialsSchema = z.object({
  items: z.array(materialUploadItemSchema).min(1, "Hãy chọn ít nhất một ảnh.").max(10, "Mỗi lần tối đa 10 ảnh."),
  publishNow: z.boolean().default(false),
});

export const materialUpdateSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "Hãy nhập tên ảnh.").max(160, "Tên ảnh tối đa 160 ký tự."),
  description: z.string().trim().max(1000, "Mô tả tối đa 1000 ký tự.").default(""),
});

export const materialStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["draft", "published", "hidden"]),
});

export const materialCategoryUpdateSchema = z.object({
  ids: z.array(z.uuid()).min(1, "Hãy chọn ít nhất một ảnh.").max(500, "Mỗi lần đổi tối đa 500 ảnh."),
  category: materialCategorySchema,
});

export const materialPinSchema = z.object({ id: z.uuid(), pinned: z.boolean() });
export const materialFavoriteSchema = z.object({ id: z.uuid(), favorite: z.boolean() });
export const materialIdSchema = z.object({ id: z.uuid() });
export const materialListSchema = z.object({ q: z.string().trim().max(80).optional() });
export const materialArchiveSchema = z.object({
  ids: z.array(z.uuid()).min(1, "Hãy chọn ít nhất một ảnh.").max(100, "Mỗi lần tải tối đa 100 ảnh."),
});
