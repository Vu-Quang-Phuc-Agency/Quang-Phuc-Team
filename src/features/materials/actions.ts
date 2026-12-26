"use server";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { action } from "@/lib/action";
import { listCategories } from "@/lib/categories-server";
import { setPinterestSources, SETTING_KEYS } from "@/lib/settings";
import { normalizePinterestUrl } from "./pinterest";
import {
  createMaterials,
  deleteMaterial,
  getMaterialForEditor,
  getPinterestImportCandidates,
  getPublishedMaterial,
  listFavoriteMaterials,
  listMaterialsForAdmin,
  listPublishedMaterials,
  setMaterialFavorite,
  setMaterialPinned,
  setMaterialsCategory,
  setMaterialStatus,
  updateMaterial,
} from "./service";
import {
  createMaterialsSchema,
  materialFavoriteSchema,
  materialCategoryUpdateSchema,
  materialIdSchema,
  materialListSchema,
  materialPinSchema,
  materialStatusSchema,
  materialUpdateSchema,
} from "./schemas";

export const createMaterialsAction = action({
  schema: createMaterialsSchema,
  permission: "material:write",
  handler: (input, { user }) => createMaterials(user, input.items, input.publishNow),
});

export const updateMaterialAction = action({
  schema: materialUpdateSchema,
  permission: "material:write",
  handler: (input, { user }) => updateMaterial(user, input.id, input.title, input.description),
});

export const setMaterialStatusAction = action({
  schema: materialStatusSchema,
  permission: "material:write",
  handler: (input, { user }) => setMaterialStatus(user, input.id, input.status),
});

export const setMaterialsCategoryAction = action({
  schema: materialCategoryUpdateSchema,
  permission: "material:write",
  handler: (input, { user }) => setMaterialsCategory(user, input.ids, input.categoryId),
});

export const setMaterialPinnedAction = action({
  schema: materialPinSchema,
  permission: "material:write",
  handler: (input, { user }) => setMaterialPinned(user, input.id, input.pinned),
});

export const deleteMaterialAction = action({
  schema: materialIdSchema,
  permission: "material:write",
  handler: (input, { user }) => deleteMaterial(user, input.id),
});

export const getMaterialEditorAction = action({
  schema: materialIdSchema,
  permission: "material:write",
  handler: (input) => getMaterialForEditor(input.id),
});

export const listAdminMaterialsAction = action({
  schema: materialListSchema,
  permission: "material:write",
  handler: () => listMaterialsForAdmin(),
});

export const listMaterialCategoriesAction = action({
  schema: z.object({}),
  permission: "material:read",
  handler: () => listCategories("material"),
});

export const listMaterialsAction = action({
  schema: z.object({}),
  permission: "material:read",
  handler: (_input, { user }) => listPublishedMaterials(user),
});

export const listFavoriteMaterialsAction = action({
  schema: z.object({}),
  permission: "material:read",
  handler: (_input, { user }) => listFavoriteMaterials(user),
});

export const getMaterialAction = action({
  schema: materialIdSchema,
  permission: "material:read",
  handler: (input, { user }) => getPublishedMaterial(user, input.id),
});

export const setMaterialFavoriteAction = action({
  schema: materialFavoriteSchema,
  permission: "material:read",
  handler: (input, { user }) => setMaterialFavorite(user, input.id, input.favorite),
});

export const resolvePinterestImportAction = action({
  schema: z.object({}),
  permission: "material:write",
  handler: () => getPinterestImportCandidates(),
});

export const setPinterestSourcesAction = action({
  schema: z.object({
    values: z.array(z.string().trim().max(500)).max(20, "Tối đa 20 nguồn Pinterest."),
  }),
  permission: "system:settings",
  handler: async (input, { user }) => {
    const values = [
      ...new Set(
        input.values
          .map((value) => value.trim())
          .filter(Boolean)
          .map((value) => normalizePinterestUrl(value)),
      ),
    ];
    await setPinterestSources(values);
    await writeAudit({
      actorId: user.id,
      action: "settings.pinterest_sources",
      targetType: "setting",
      targetId: SETTING_KEYS.pinterestSources,
      meta: { count: values.length, values },
    });
    return { values };
  },
});
