/** Shared /thongtin form configuration: safe for both client components and server code. */

export type ThongtinMode = "registration" | "feedback";

export type ThongtinOptionalField = "email";

export type ThongtinFormSettings = {
  mode: ThongtinMode;
  registrationEnabled: boolean;
  feedbackEnabled: boolean;
  registrationIntro: string;
  registrationSuccessMessage: string;
  feedbackIntro: string;
  feedbackSuccessMessage: string;
  optionalFields: Record<ThongtinOptionalField, boolean>;
};

export const DEFAULT_FORM_SETTINGS: ThongtinFormSettings = {
  mode: "registration",
  registrationEnabled: true,
  feedbackEnabled: true,
  registrationIntro:
    "Điền thông tin để gửi hồ sơ tham gia Agency Quang Phúc. Ban quản trị sẽ xem xét và phản hồi qua mã hồ sơ.",
  registrationSuccessMessage: "Hồ sơ đã được gửi thành công. Ban quản trị sẽ xem xét và thông báo kết quả cho bạn.",
  feedbackIntro: "Chia sẻ góp ý, báo lỗi hoặc đề xuất của bạn để ban quản trị xử lý nhanh hơn.",
  feedbackSuccessMessage: "Góp ý đã được gửi. Cảm ơn bạn đã dành thời gian chia sẻ.",
  optionalFields: { email: true },
};

export const OPTIONAL_FIELD_LABELS: Record<ThongtinOptionalField, string> = {
  email: "Email liên hệ",
};

export const MODE_LABELS: Record<ThongtinMode, string> = {
  registration: "Đăng ký thành viên",
  feedback: "Gửi góp ý",
};

const MAX_TEXT = 2_000;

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
    optionalFields: {
      email: flag(optional.email, true),
    },
  };
}
