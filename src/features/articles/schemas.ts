import { z } from "zod";

export const ARTICLE_CATEGORY_LABEL = {
  policy: "Chính sách",
  knowledge: "Kiến thức",
  faq: "Hỏi đáp",
  other: "Khác",
} as const;

export const ARTICLE_CATEGORIES = ["knowledge", "policy", "faq", "other"] as const;
export type ArticleCategoryValue = (typeof ARTICLE_CATEGORIES)[number];

export const ARTICLE_STATUS_LABEL = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
} as const;

export const articleAttachmentSchema = z.object({
  fileId: z.uuid(),
  name: z.string().trim().min(1, "Tên tệp không được để trống.").max(160, "Tên tệp tối đa 160 ký tự."),
});
export type ArticleAttachment = z.output<typeof articleAttachmentSchema>;

export const articleInputSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(3, "Tiêu đề tối thiểu 3 ký tự.").max(200, "Tiêu đề tối đa 200 ký tự."),
  summary: z.string().trim().max(500, "Tóm tắt tối đa 500 ký tự.").default(""),
  body: z.string().trim().min(1, "Hãy nhập nội dung bài viết.").max(50000, "Nội dung quá dài."),
  category: z.enum(ARTICLE_CATEGORIES),
  source: z.string().trim().max(300, "Nguồn tối đa 300 ký tự.").default(""),
  contentUpdatedAt: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Ngày cập nhật không hợp lệ.")
    .optional(),
  coverFileId: z.uuid().nullable().optional(),
  attachments: z.array(articleAttachmentSchema).max(10, "Tối đa 10 tệp đính kèm.").default([]),
  isPinned: z.boolean().default(false),
});
export type ArticleInput = z.input<typeof articleInputSchema>;
export type ArticleValues = z.output<typeof articleInputSchema>;

export const articleStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["draft", "published", "hidden"]),
});

export const articlePinSchema = z.object({ id: z.uuid(), pinned: z.boolean() });
export const articleIdSchema = z.object({ id: z.uuid() });
export const articleSlugSchema = z.object({ slug: z.string().trim().min(1, "Thiếu đường dẫn bài viết.").max(200) });

export const articleListSchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.enum(ARTICLE_CATEGORIES).optional(),
});
