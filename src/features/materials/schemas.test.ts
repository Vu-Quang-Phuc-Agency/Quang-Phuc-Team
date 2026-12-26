import { describe, expect, it } from "vitest";
import { categoryFilterFromParam, materialCategoryUpdateSchema, materialUploadItemSchema } from "./schemas";

const uuid = "8a6e0804-2bd0-4672-b79d-d97027f9071a";

const uploadItem = {
  title: "Ảnh mẫu",
  originalFileId: uuid,
  processedFileId: uuid,
  fitMode: "crop",
};

describe("categoryFilterFromParam", () => {
  it("keeps a category id or the uncategorized filter from the URL", () => {
    expect(categoryFilterFromParam(uuid)).toBe(uuid);
    expect(categoryFilterFromParam("none")).toBe("none");
  });

  it("falls back to every category for missing or unknown values", () => {
    expect(categoryFilterFromParam(null)).toBe("all");
    expect(categoryFilterFromParam(undefined)).toBe("all");
    expect(categoryFilterFromParam("nguoi")).toBe("all");
    expect(categoryFilterFromParam("")).toBe("all");
  });
});

describe("materialUploadItemSchema", () => {
  it("treats a missing or empty category as uncategorized", () => {
    const missing = materialUploadItemSchema.safeParse(uploadItem);
    expect(missing.success && missing.data.categoryId).toBe(null);
    const empty = materialUploadItemSchema.safeParse({ ...uploadItem, categoryId: "" });
    expect(empty.success && empty.data.categoryId).toBe(null);
  });

  it("accepts a category id and rejects other values", () => {
    expect(materialUploadItemSchema.safeParse({ ...uploadItem, categoryId: uuid }).success).toBe(true);
    expect(materialUploadItemSchema.safeParse({ ...uploadItem, categoryId: "person" }).success).toBe(false);
  });
});

describe("materialCategoryUpdateSchema", () => {
  it("needs at least one id; the category may be cleared", () => {
    expect(materialCategoryUpdateSchema.safeParse({ ids: [], categoryId: uuid }).success).toBe(false);
    expect(materialCategoryUpdateSchema.safeParse({ ids: [uuid], categoryId: uuid }).success).toBe(true);
    expect(materialCategoryUpdateSchema.safeParse({ ids: [uuid], categoryId: null }).success).toBe(true);
    expect(materialCategoryUpdateSchema.safeParse({ ids: ["not-a-uuid"], categoryId: null }).success).toBe(false);
  });
});
