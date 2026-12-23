import { describe, expect, it } from "vitest";
import {
  MATERIAL_CATEGORY_PARAM,
  categoryFilterFromParam,
  materialCategoryUpdateSchema,
  materialUploadItemSchema,
} from "./schemas";

const uuid = "8a6e0804-2bd0-4672-b79d-d97027f9071a";

const uploadItem = {
  title: "Ảnh mẫu",
  originalFileId: uuid,
  processedFileId: uuid,
  fitMode: "crop",
};

describe("categoryFilterFromParam", () => {
  it("maps the Vietnamese URL values back to categories", () => {
    expect(categoryFilterFromParam(MATERIAL_CATEGORY_PARAM.person)).toBe("person");
    expect(categoryFilterFromParam(MATERIAL_CATEGORY_PARAM.scenery)).toBe("scenery");
  });

  it("falls back to every category for missing or unknown values", () => {
    expect(categoryFilterFromParam(null)).toBe("all");
    expect(categoryFilterFromParam(undefined)).toBe("all");
    expect(categoryFilterFromParam("person")).toBe("all");
    expect(categoryFilterFromParam("")).toBe("all");
  });
});

describe("materialUploadItemSchema", () => {
  it("requires a category", () => {
    const result = materialUploadItemSchema.safeParse(uploadItem);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("Hãy chọn loại ảnh.");
  });

  it("accepts both categories", () => {
    expect(materialUploadItemSchema.safeParse({ ...uploadItem, category: "person" }).success).toBe(true);
    expect(materialUploadItemSchema.safeParse({ ...uploadItem, category: "scenery" }).success).toBe(true);
    expect(materialUploadItemSchema.safeParse({ ...uploadItem, category: "food" }).success).toBe(false);
  });
});

describe("materialCategoryUpdateSchema", () => {
  it("needs at least one id and a valid category", () => {
    expect(materialCategoryUpdateSchema.safeParse({ ids: [], category: "person" }).success).toBe(false);
    expect(materialCategoryUpdateSchema.safeParse({ ids: [uuid], category: "scenery" }).success).toBe(true);
    expect(materialCategoryUpdateSchema.safeParse({ ids: ["not-a-uuid"], category: "person" }).success).toBe(false);
  });
});
