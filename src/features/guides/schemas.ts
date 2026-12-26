import { z } from "zod";
import { categoryIdSchema } from "@/lib/categories";
import { isAllowedEmbedUrl } from "@/lib/video";

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .or(z.literal(""))
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || /^https:\/\//.test(v), "Link phải bắt đầu bằng https://");

const embedUrl = optionalUrl.refine(
  (v) => v === undefined || isAllowedEmbedUrl(v),
  "Chỉ nhận link YouTube hoặc TikTok.",
);

export const CONTENT_STATUS_LABEL = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
} as const;

export const guideInputSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(3, "Tiêu đề có ít nhất 3 ký tự.").max(160, "Tiêu đề tối đa 160 ký tự."),
    description: z.string().trim().max(2000, "Mô tả tối đa 2000 ký tự.").default(""),
    thumbnailFileId: z.uuid().nullable().optional(),
    videoKind: z.enum(["upload", "embed"]),
    videoFileId: z.uuid().nullable().optional(),
    videoEmbedUrl: embedUrl,
    isPinned: z.boolean().default(false),
    categoryId: categoryIdSchema,
  })
  .superRefine((value, ctx) => {
    if (value.videoKind === "upload" && !value.videoFileId) {
      ctx.addIssue({ code: "custom", path: ["videoFileId"], message: "Hãy tải lên video hướng dẫn." });
    }
    if (value.videoKind === "embed" && !value.videoEmbedUrl) {
      ctx.addIssue({ code: "custom", path: ["videoEmbedUrl"], message: "Hãy dán link YouTube hoặc TikTok." });
    }
  });
export type GuideInput = z.input<typeof guideInputSchema>;

export const guideIdSchema = z.object({ id: z.uuid() });

export const guideStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["draft", "published", "hidden"]),
});

export const guidePinSchema = z.object({ id: z.uuid(), pinned: z.boolean() });

export const guideListSchema = z.object({ q: z.string().trim().max(80).optional() });
