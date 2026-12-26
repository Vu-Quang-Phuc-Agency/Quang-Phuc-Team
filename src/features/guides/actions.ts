"use server";
import { z } from "zod";
import { action } from "@/lib/action";
import { listCategories } from "@/lib/categories-server";
import {
  deleteGuide,
  getGuideForEditor,
  getPublishedGuide,
  listGuidesForAdmin,
  listPublishedGuides,
  saveGuide,
  setGuidePinned,
  setGuideStatus,
} from "./service";
import { guideIdSchema, guideInputSchema, guideListSchema, guidePinSchema, guideStatusSchema } from "./schemas";

export const saveGuideAction = action({
  schema: guideInputSchema,
  permission: "guide:write",
  handler: (input, { user }) => saveGuide(user, input),
});

export const setGuideStatusAction = action({
  schema: guideStatusSchema,
  permission: "guide:write",
  handler: (input, { user }) => setGuideStatus(user, input.id, input.status),
});

export const setGuidePinnedAction = action({
  schema: guidePinSchema,
  permission: "guide:write",
  handler: (input, { user }) => setGuidePinned(user, input.id, input.pinned),
});

export const deleteGuideAction = action({
  schema: guideIdSchema,
  permission: "guide:write",
  handler: (input, { user }) => deleteGuide(user, input.id),
});

export const getGuideEditorAction = action({
  schema: guideIdSchema,
  permission: "guide:write",
  handler: (input) => getGuideForEditor(input.id),
});

export const listAdminGuidesAction = action({
  schema: guideListSchema,
  permission: "guide:write",
  handler: () => listGuidesForAdmin(),
});

export const listGuideCategoriesAction = action({
  schema: z.object({}),
  permission: "guide:read",
  handler: () => listCategories("guide"),
});

export const listGuidesAction = action({
  schema: guideListSchema,
  permission: "guide:read",
  handler: (input) => listPublishedGuides(input),
});

export const getGuideAction = action({
  schema: guideIdSchema,
  permission: "guide:read",
  handler: (input) => getPublishedGuide(input.id),
});
