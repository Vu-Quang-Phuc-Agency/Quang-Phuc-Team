"use server";
import { z } from "zod";
import { action } from "@/lib/action";
import { deleteDownloads, listAllDownloads, listMyDownloads, previewMedia, purgeDownloads } from "./service";
import { deleteDownloadsSchema, myDownloadsSchema, previewSchema, purgeDownloadsSchema } from "./schemas";

export const previewDownload = action({
  schema: previewSchema,
  permission: "download:use",
  handler: (input) => previewMedia(input.url),
});

export const getMyDownloads = action({
  schema: myDownloadsSchema,
  permission: "download:use",
  handler: (input, { user }) => listMyDownloads(user.id, input.platform),
});

export const getAllDownloads = action({
  schema: z.object({}),
  permission: "download:view_all",
  handler: () => listAllDownloads(),
});

export const deleteDownloadsAction = action({
  schema: deleteDownloadsSchema,
  permission: "download:manage",
  handler: (input, { user }) => deleteDownloads(user, input.ids),
});

export const purgeDownloadsAction = action({
  schema: purgeDownloadsSchema,
  permission: "download:manage",
  handler: (input, { user }) => purgeDownloads(user, input.olderThanDays),
});
