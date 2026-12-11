import { z } from "zod";

export const APPLICATION_STATUS_LABEL = {
  PENDING_APPROVAL: "Chờ duyệt",
  UNDER_REVIEW: "Đang xem xét",
  NEED_MORE_INFO: "Cần bổ sung",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
} as const;

export const APPLICATION_STATUS_VARIANT = {
  PENDING_APPROVAL: "warning",
  UNDER_REVIEW: "brand",
  NEED_MORE_INFO: "warning",
  APPROVED: "success",
  REJECTED: "danger",
} as const;

export const CAPCUT_EXPERIENCE_OPTIONS = [
  "Chưa từng sử dụng",
  "Mới bắt đầu (dưới 3 tháng)",
  "Đã quen cơ bản (3–12 tháng)",
  "Thành thạo (trên 1 năm)",
] as const;

export const AVAILABILITY_OPTIONS = [
  "Linh hoạt theo lịch",
  "Buổi sáng",
  "Buổi chiều",
  "Buổi tối",
  "Cuối tuần",
  "Khác",
] as const;

export const SKILL_OPTIONS = [
  "Cắt ghép cơ bản",
  "Hiệu ứng & chuyển cảnh",
  "Phụ đề & text",
  "Chỉnh màu",
  "Kịch bản & nội dung",
  "Quay dựng",
  "Âm thanh",
  "Thiết kế ảnh",
  "Khác",
] as const;

export const APPLICATION_UPDATE_FIELDS = [
  "fullName",
  "phone",
  "zaloPhone",
  "zaloName",
  "contactEmail",
  "department",
  "skills",
  "otherSkills",
  "capcutExperience",
  "availability",
  "reason",
  "introduction",
] as const;

export type ApplicationUpdateField = (typeof APPLICATION_UPDATE_FIELDS)[number];

export const APPLICATION_FIELD_LABEL: Record<ApplicationUpdateField, string> = {
  fullName: "Họ và tên",
  phone: "Số điện thoại",
  zaloPhone: "Số Zalo",
  zaloName: "Tên Zalo",
  contactEmail: "Email liên hệ",
  department: "Nhóm / bộ phận",
  skills: "Kỹ năng",
  otherSkills: "Kỹ năng khác",
  capcutExperience: "Kinh nghiệm CapCut",
  availability: "Thời gian tham gia",
  reason: "Lý do tham gia",
  introduction: "Giới thiệu bản thân",
};

const email = z
  .string()
  .trim()
  .max(120, "Email tối đa 120 ký tự.")
  .refine((value) => value === "" || z.email().safeParse(value).success, "Email chưa đúng định dạng.")
  .default("");

const phone = z
  .string()
  .trim()
  .min(8, "Số điện thoại cần ít nhất 8 chữ số.")
  .max(20, "Số điện thoại tối đa 20 ký tự.")
  .regex(/^[+0-9().\s-]+$/, "Số điện thoại chỉ gồm số và ký tự + ( ) . -");

const password = z
  .string()
  .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
  .max(100, "Mật khẩu tối đa 100 ký tự.")
  .regex(/[A-Za-z]/, "Mật khẩu cần ít nhất một chữ cái.")
  .regex(/\d/, "Mật khẩu cần ít nhất một chữ số.");

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Tên đăng nhập cần ít nhất 3 ký tự.")
  .max(32, "Tên đăng nhập tối đa 32 ký tự.")
  .regex(/^[a-z0-9._]+$/, "Tên đăng nhập chỉ gồm chữ thường, số, dấu chấm và gạch dưới.");

const skills = z.array(z.string().trim().max(80)).max(20).default([]);
const department = z.string().trim().min(1, "Hãy chọn nhóm hoặc bộ phận.").max(80);
const capcutExperience = z.string().trim().min(1, "Hãy chọn mức kinh nghiệm CapCut.").max(80);
const availability = z.string().trim().min(1, "Hãy chọn thời gian bạn có thể tham gia.").max(80);

export const createApplicationSchema = z
  .object({
    username,
    password,
    confirmPassword: z.string(),
    fullName: z.string().trim().min(2, "Hãy nhập họ và tên.").max(120, "Họ và tên tối đa 120 ký tự."),
    phone,
    zaloPhone: phone,
    zaloName: z.string().trim().min(2, "Hãy nhập tên Zalo.").max(80, "Tên Zalo tối đa 80 ký tự."),
    contactEmail: email,
    department,
    skills,
    otherSkills: z.string().trim().max(1_000, "Kỹ năng khác tối đa 1000 ký tự.").default(""),
    capcutExperience,
    availability,
    reason: z.string().trim().min(20, "Hãy chia sẻ lý do ít nhất 20 ký tự.").max(2_000, "Lý do tối đa 2000 ký tự."),
    introduction: z.string().trim().max(2_000, "Phần giới thiệu tối đa 2000 ký tự.").default(""),
    confirmed: z.boolean().refine((value) => value, "Bạn cần xác nhận thông tin là chính xác."),
    agreed: z.boolean().refine((value) => value, "Bạn cần đồng ý cho ban quản trị xử lý hồ sơ."),
    website: z.string().max(200).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Mật khẩu nhập lại chưa khớp." });
    }
  });

export type CreateApplicationInput = z.input<typeof createApplicationSchema>;

export const lookupApplicationSchema = z.object({
  code: z.string().trim().toUpperCase().min(6, "Hãy nhập mã hồ sơ.").max(32),
  password: z.string().min(1, "Hãy nhập mật khẩu đã đặt khi gửi hồ sơ.").max(100),
});

export const updateApplicationSchema = z.object({
  code: z.string().trim().toUpperCase().min(6).max(32),
  password: z.string().min(1).max(100),
  fullName: z.string().trim().min(2, "Hãy nhập họ và tên.").max(120).optional(),
  phone: phone.optional(),
  zaloPhone: phone.optional(),
  zaloName: z.string().trim().min(2, "Hãy nhập tên Zalo.").max(80).optional(),
  contactEmail: email.optional(),
  department: department.optional(),
  skills: skills.optional(),
  otherSkills: z.string().trim().max(1_000).optional(),
  capcutExperience: capcutExperience.optional(),
  availability: availability.optional(),
  reason: z.string().trim().min(20, "Hãy chia sẻ lý do ít nhất 20 ký tự.").max(2_000).optional(),
  introduction: z.string().trim().max(2_000).optional(),
});

export type LookupApplicationInput = z.input<typeof lookupApplicationSchema>;
export type UpdateApplicationInput = z.input<typeof updateApplicationSchema>;

export const applicationListSchema = z.object({
  status: z.enum(["all", "PENDING_APPROVAL", "UNDER_REVIEW", "NEED_MORE_INFO", "APPROVED", "REJECTED"]).default("all"),
  q: z.string().trim().max(100).default(""),
});

export const applicationIdSchema = z.object({ id: z.uuid() });

export const adminNoteSchema = z.object({
  id: z.uuid(),
  internalNote: z.string().trim().max(2_000, "Ghi chú tối đa 2000 ký tự.").default(""),
});

export const startReviewSchema = z.object({ id: z.uuid() });

export const approveApplicationSchema = z.object({
  id: z.uuid(),
  message: z.string().trim().max(1_000, "Lời nhắn tối đa 1000 ký tự.").default(""),
});

export const rejectApplicationSchema = z.object({
  id: z.uuid(),
  message: z.string().trim().min(10, "Hãy nêu lý do từ chối ít nhất 10 ký tự.").max(1_000, "Lý do tối đa 1000 ký tự."),
});

export const requestInfoSchema = z.object({
  id: z.uuid(),
  requestedFields: z.array(z.enum(APPLICATION_UPDATE_FIELDS)).min(1, "Hãy chọn ít nhất một thông tin cần bổ sung."),
  message: z
    .string()
    .trim()
    .min(10, "Hãy ghi rõ nội dung cần bổ sung, ít nhất 10 ký tự.")
    .max(1_000, "Lời nhắn tối đa 1000 ký tự."),
});
