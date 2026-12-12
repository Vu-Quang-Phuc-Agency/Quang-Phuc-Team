import { describe, expect, it } from "vitest";
import { formSettingsSchema } from "./schemas";

const valid = {
  mode: "registration" as const,
  registrationEnabled: true,
  feedbackEnabled: false,
  registrationIntro: "Hãy điền thông tin để gửi hồ sơ tham gia team.",
  registrationSuccessMessage: "Hồ sơ đã được gửi tới ban quản trị.",
  feedbackIntro: "Chia sẻ ý kiến của bạn để team hoàn thiện hơn.",
  feedbackSuccessMessage: "Cảm ơn bạn đã gửi góp ý.",
  optionalFields: { email: true },
};

describe("formSettingsSchema", () => {
  it("accepts valid settings", () => {
    expect(formSettingsSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects unknown modes", () => {
    expect(formSettingsSchema.safeParse({ ...valid, mode: "closed" }).success).toBe(false);
  });

  it("rejects overly short messages", () => {
    expect(formSettingsSchema.safeParse({ ...valid, feedbackIntro: "Ngắn" }).success).toBe(false);
  });
});
