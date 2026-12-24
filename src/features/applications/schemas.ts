import { z } from "zod";
import {
  requiredBirthDate,
  requiredCapcutId,
  requiredCapcutUid,
  requiredPhone,
  requiredRegion,
} from "@/lib/creator-fields";
import { usernameSchema } from "@/lib/username";

export const APPLICATION_STATUS_LABEL = {
  PENDING_APPROVAL: "Chờ duyệt",
  UNDER_REVIEW: "Đang xem xét",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
} as const;

export const APPLICATION_STATUS_VARIANT = {
  PENDING_APPROVAL: "warning",
  UNDER_REVIEW: "brand",
  APPROVED: "success",
  REJECTED: "danger",
} as const;

/** Creator identity collected by the public form and editable by admins until approval. */
export const applicationDetailsSchema = z.object({
  fullName: z.string().trim().min(2, "Hãy nhập họ và tên.").max(80, "Họ và tên tối đa 80 ký tự."),
  phone: requiredPhone,
  capcutId: requiredCapcutId,
  capcutUid: requiredCapcutUid,
  birthDate: requiredBirthDate,
  region: requiredRegion,
  contactEmail: z
    .string()
    .trim()
    .min(1, "Hãy nhập email liên hệ.")
    .max(120, "Email tối đa 120 ký tự.")
    .refine((value) => value === "" || z.email().safeParse(value).success, "Email chưa đúng định dạng."),
});

export type ApplicationDetails = z.output<typeof applicationDetailsSchema>;
export type ApplicationField = keyof ApplicationDetails;

/** Display order for the form, the confirmation step and the admin view. */
export const APPLICATION_FIELDS = [
  "fullName",
  "phone",
  "capcutId",
  "capcutUid",
  "birthDate",
  "region",
  "contactEmail",
] as const satisfies readonly ApplicationField[];

export const APPLICATION_FIELD_LABEL: Record<ApplicationField, string> = {
  fullName: "Họ và tên",
  phone: "Số điện thoại (Zalo)",
  capcutId: "CapCut ID",
  capcutUid: "CapCut UID",
  birthDate: "Ngày tháng năm sinh",
  region: "Khu vực đang ở",
  contactEmail: "Email liên hệ",
};

export const createApplicationSchema = applicationDetailsSchema.extend({
  confirmed: z.boolean().refine((value) => value, "Bạn cần xác nhận thông tin là chính xác."),
  agreed: z.boolean().refine((value) => value, "Bạn cần đồng ý cho ban quản trị xử lý hồ sơ."),
  website: z.string().max(200),
});

export type CreateApplicationInput = z.output<typeof createApplicationSchema>;

export const applicationListSchema = z.object({
  status: z.enum(["all", "PENDING_APPROVAL", "UNDER_REVIEW", "APPROVED", "REJECTED"]).default("all"),
  q: z.string().trim().max(100).default(""),
});

export const applicationIdSchema = z.object({ id: z.uuid() });

export const updateApplicationSchema = applicationDetailsSchema.extend({ id: z.uuid() });

export const adminNoteSchema = z.object({
  id: z.uuid(),
  internalNote: z.string().trim().max(2_000, "Ghi chú tối đa 2000 ký tự.").default(""),
});

export const startReviewSchema = z.object({ id: z.uuid() });

export const approveApplicationSchema = z.object({ id: z.uuid(), username: usernameSchema });

export const rejectApplicationSchema = z.object({
  id: z.uuid(),
  message: z.string().trim().min(10, "Hãy nêu lý do từ chối ít nhất 10 ký tự.").max(1_000, "Lý do tối đa 1000 ký tự."),
});
