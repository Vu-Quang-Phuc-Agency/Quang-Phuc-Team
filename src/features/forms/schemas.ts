import { z } from "zod";

export const formSettingsSchema = z.object({
  mode: z.enum(["registration", "feedback"]),
  registrationEnabled: z.boolean(),
  feedbackEnabled: z.boolean(),
  registrationIntro: z.string().trim().min(10, "Lời giới thiệu cần ít nhất 10 ký tự.").max(2_000),
  registrationSuccessMessage: z.string().trim().min(10, "Thông báo sau khi gửi cần ít nhất 10 ký tự.").max(1_000),
  feedbackIntro: z.string().trim().min(10, "Lời giới thiệu cần ít nhất 10 ký tự.").max(2_000),
  feedbackSuccessMessage: z.string().trim().min(10, "Thông báo sau khi gửi cần ít nhất 10 ký tự.").max(1_000),
  departments: z
    .array(z.string().trim().min(1, "Tên nhóm không được để trống.").max(80, "Tên nhóm tối đa 80 ký tự."))
    .min(1, "Cần ít nhất một nhóm/bộ phận.")
    .max(30, "Tối đa 30 nhóm/bộ phận."),
  optionalFields: z.object({
    email: z.boolean(),
    otherSkills: z.boolean(),
    introduction: z.boolean(),
  }),
});

export type FormSettingsInput = z.input<typeof formSettingsSchema>;
