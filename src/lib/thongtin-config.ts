/** Shared /thongtin form configuration: safe for both client components and server code. */

export type ThongtinMode = "registration" | "feedback";

export type ThongtinOptionalField = "email" | "otherSkills" | "introduction";

export type ThongtinFormSettings = {
  mode: ThongtinMode;
  registrationEnabled: boolean;
  feedbackEnabled: boolean;
  registrationIntro: string;
  registrationSuccessMessage: string;
  feedbackIntro: string;
  feedbackSuccessMessage: string;
  departments: string[];
  optionalFields: Record<ThongtinOptionalField, boolean>;
};

export const DEFAULT_DEPARTMENTS = ["Nội dung & Kịch bản", "Edit CapCut", "Thiết kế & Hình ảnh", "Kênh & Cộng đồng"];

export const DEFAULT_FORM_SETTINGS: ThongtinFormSettings = {
  mode: "registration",
  registrationEnabled: true,
  feedbackEnabled: true,
  registrationIntro:
    "Điền thông tin để gửi hồ sơ tham gia Agency Quang Phúc. Ban quản trị sẽ xem xét và phản hồi qua mã hồ sơ.",
  registrationSuccessMessage: "Hồ sơ đã được gửi thành công. Hãy lưu mã hồ sơ và mật khẩu để tra cứu kết quả.",
  feedbackIntro: "Chia sẻ góp ý, báo lỗi hoặc đề xuất của bạn để ban quản trị xử lý nhanh hơn.",
  feedbackSuccessMessage: "Góp ý đã được gửi. Cảm ơn bạn đã dành thời gian chia sẻ.",
  departments: DEFAULT_DEPARTMENTS,
  optionalFields: { email: true, otherSkills: true, introduction: true },
};

export const OPTIONAL_FIELD_LABELS: Record<ThongtinOptionalField, string> = {
  email: "Email liên hệ",
  otherSkills: "Kỹ năng khác",
  introduction: "Giới thiệu bản thân",
};

export const MODE_LABELS: Record<ThongtinMode, string> = {
  registration: "Đăng ký thành viên",
  feedback: "Gửi góp ý",
};

const MAX_TEXT = 2_000;
const MAX_DEPARTMENTS = 30;
const MAX_DEPARTMENT_LENGTH = 80;

function text(value: unknown, fallback: string, max = MAX_TEXT): string {
  return typeof value === "string" ? value.trim().slice(0, max) : fallback;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** Tolerates partial/legacy settings rows and keeps values within safe bounds. */
export function normalizeThongtinSettings(value: unknown): ThongtinFormSettings {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const optional =
    input.optionalFields && typeof input.optionalFields === "object"
      ? (input.optionalFields as Record<string, unknown>)
      : {};
  const rawDepartments = Array.isArray(input.departments) ? input.departments : [];
  const departments = rawDepartments
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, MAX_DEPARTMENT_LENGTH))
    .filter(Boolean);
  const uniqueDepartments = [...new Set(departments)].slice(0, MAX_DEPARTMENTS);

  return {
    mode: input.mode === "feedback" ? "feedback" : "registration",
    registrationEnabled: flag(input.registrationEnabled, DEFAULT_FORM_SETTINGS.registrationEnabled),
    feedbackEnabled: flag(input.feedbackEnabled, DEFAULT_FORM_SETTINGS.feedbackEnabled),
    registrationIntro: text(input.registrationIntro, DEFAULT_FORM_SETTINGS.registrationIntro),
    registrationSuccessMessage: text(
      input.registrationSuccessMessage,
      DEFAULT_FORM_SETTINGS.registrationSuccessMessage,
      1_000,
    ),
    feedbackIntro: text(input.feedbackIntro, DEFAULT_FORM_SETTINGS.feedbackIntro),
    feedbackSuccessMessage: text(input.feedbackSuccessMessage, DEFAULT_FORM_SETTINGS.feedbackSuccessMessage, 1_000),
    departments: uniqueDepartments.length > 0 ? uniqueDepartments : DEFAULT_DEPARTMENTS,
    optionalFields: {
      email: flag(optional.email, true),
      otherSkills: flag(optional.otherSkills, true),
      introduction: flag(optional.introduction, true),
    },
  };
}
