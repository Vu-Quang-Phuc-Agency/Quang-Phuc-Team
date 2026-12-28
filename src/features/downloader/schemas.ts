import { z } from "zod";

export const previewSchema = z.object({
  url: z.string().trim().min(1, "Hãy dán link TikTok hoặc Instagram.").max(2048, "Link quá dài."),
});

/** The download page has one tab per platform, each with its own history. */
export const MEDIA_PLATFORMS = ["tiktok", "instagram"] as const;

export const myDownloadsSchema = z.object({ platform: z.enum(MEDIA_PLATFORMS) });

/** Admin clean-up (docs/01-scope.md §12.3): chosen rows, or everything older than N days. */
export const DOWNLOAD_PURGE_DAYS = [7, 30, 90] as const;

export const deleteDownloadsSchema = z.object({
  ids: z.array(z.uuid()).min(1, "Hãy chọn ít nhất một dòng.").max(100),
});

export const purgeDownloadsSchema = z.object({
  olderThanDays: z.union([z.literal(7), z.literal(30), z.literal(90)]),
});

/** video / audio / image = one file. zip = every image of a slideshow/carousel in one archive. */
export const DOWNLOAD_KINDS = ["video", "audio", "image", "zip"] as const;

export const fileQuerySchema = z.object({
  url: z.string().trim().min(1).max(2048),
  kind: z.enum(DOWNLOAD_KINDS),
  index: z.coerce.number().int().min(0).max(49).default(0),
});

export const PREVIEW_KINDS = ["image", "video", "cover"] as const;

export const previewQuerySchema = z.object({
  url: z.string().trim().min(1).max(2048),
  kind: z.enum(PREVIEW_KINDS).default("image"),
  index: z.coerce.number().int().min(0).max(49).default(0),
});
