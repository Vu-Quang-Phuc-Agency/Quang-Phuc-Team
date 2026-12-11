import { z } from "zod";

export const FEEDBACK_STATUS_LABEL = {
  new: "Mới",
  received: "Đã tiếp nhận",
  in_progress: "Đang xử lý",
  resolved: "Đã giải quyết",
} as const;

export const FEEDBACK_STATUS_VARIANT = {
  new: "warning",
  received: "brand",
  in_progress: "brand",
  resolved: "success",
} as const;

export const FEEDBACK_CATEGORY_LABEL = {
  bug: "Báo lỗi",
  suggestion: "Đề xuất",
  complaint: "Khiếu nại",
  support: "Cần hỗ trợ",
  other: "Khác",
} as const;

export const FEEDBACK_CATEGORY_OPTIONS = ["bug", "suggestion", "complaint", "support", "other"] as const;

export const createFeedbackSchema = z
  .object({
    fullName: z.string().trim().min(2, "Hãy nhập họ tên.").max(120, "Họ tên tối đa 120 ký tự."),
    contact: z
      .string()
      .trim()
      .min(5, "Hãy nhập email hoặc số điện thoại để ban quản trị liên hệ.")
      .max(160, "Thông tin liên hệ tối đa 160 ký tự."),
    title: z.string().trim().min(5, "Tiêu đề cần ít nhất 5 ký tự.").max(150, "Tiêu đề tối đa 150 ký tự."),
    category: z.enum(FEEDBACK_CATEGORY_OPTIONS),
    content: z
      .string()
      .trim()
      .min(20, "Hãy mô tả nội dung ít nhất 20 ký tự.")
      .max(3_000, "Nội dung tối đa 3000 ký tự."),
    attachmentId: z.uuid().nullable().optional(),
    website: z.string().max(200).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (value.website) ctx.addIssue({ code: "custom", path: ["_"], message: "Không gửi được góp ý." });
  });

export type CreateFeedbackInput = z.input<typeof createFeedbackSchema>;

export const feedbackListSchema = z.object({
  status: z.enum(["all", "new", "received", "in_progress", "resolved"]).default("all"),
  q: z.string().trim().max(100).default(""),
});

export const feedbackIdSchema = z.object({ id: z.uuid() });

export const updateFeedbackStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["received", "in_progress", "resolved"]),
  adminNote: z.string().trim().max(2_000, "Ghi chú tối đa 2000 ký tự.").default(""),
});
