import { z } from "zod";

export const REPORT_TARGET_LABEL = {
  guide: "Hướng dẫn Edit",
  material: "Tư liệu",
  article: "Bài viết",
  skill: "Bài học",
  other: "Khác",
} as const;

export const REPORT_STATUS_LABEL = {
  open: "Chờ xử lý",
  resolved: "Đã xử lý",
} as const;

export const createReportSchema = z.object({
  targetType: z.enum(["guide", "material", "article", "skill", "other"]),
  targetId: z.uuid().nullable().optional(),
  targetTitle: z.string().trim().min(1).max(200),
  targetHref: z.string().trim().max(300).default(""),
  message: z
    .string()
    .trim()
    .min(10, "Hãy mô tả lỗi ít nhất 10 ký tự.")
    .max(1000, "Nội dung báo lỗi tối đa 1000 ký tự."),
});
export type CreateReportInput = z.input<typeof createReportSchema>;

export const resolveReportSchema = z.object({
  id: z.uuid(),
  resolutionNote: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự.").default(""),
});

export const reportListSchema = z.object({
  status: z.enum(["all", "open", "resolved"]).default("all"),
});
