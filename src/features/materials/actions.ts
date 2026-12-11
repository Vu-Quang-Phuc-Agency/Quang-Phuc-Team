"use server";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { action } from "@/lib/action";
import { setStringSetting, SETTING_KEYS } from "@/lib/settings";
import { normalizePinterestUrl } from "./pinterest";
import {
  createMaterials,
  deleteMaterial,
  getMaterialForEditor,
  getPinterestImportCandidates,
  getPublishedMaterial,
  listMaterialsForAdmin,
  listPublishedMaterials,
  setMaterialPinned,
  setMaterialStatus,
  updateMaterial,
} from "./service";
import {
  createMaterialsSchema,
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

export const listMaterialsAction = action({
  schema: materialListSchema,
  permission: "material:read",
  handler: (input) => listPublishedMaterials(input),
});

export const getMaterialAction = action({
  schema: materialIdSchema,
  permission: "material:read",
  handler: (input) => getPublishedMaterial(input.id),
});

export const resolvePinterestImportAction = action({
  schema: z.object({}),
  permission: "material:write",
  handler: () => getPinterestImportCandidates(),
});

export const setPinterestBoardUrlAction = action({
  schema: z.object({ value: z.string().trim().max(500) }),
  permission: "material:write",
  handler: async (input, { user }) => {
    const value = input.value ? normalizePinterestUrl(input.value) : "";
    await setStringSetting(SETTING_KEYS.pinterestBoardUrl, value);
    await writeAudit({
      actorId: user.id,
      action: "settings.pinterest_board",
      targetType: "setting",
      targetId: SETTING_KEYS.pinterestBoardUrl,
      meta: { value },
    });
    return { value };
  },
});
