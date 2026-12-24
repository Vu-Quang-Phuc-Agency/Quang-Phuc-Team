import { z } from "zod";
import {
  optionalBirthDate,
  optionalCapcutId,
  optionalPhone,
  optionalRegion,
  requiredBirthDate,
  requiredCapcutId,
  requiredCapcutUid,
  requiredPhone,
  requiredRegion,
} from "@/lib/creator-fields";
import { parseTikTokHandle } from "@/lib/tiktok-link";

const contactEmail = z
  .string()
  .trim()
  .max(120, "Email tối đa 120 ký tự.")
  .refine((value) => value === "" || z.email().safeParse(value).success, "Email không hợp lệ.")
  .optional();

const facebookUrl = z
  .string()
  .trim()
  .max(200, "Link Facebook tối đa 200 ký tự.")
  .refine(
    (value) => value === "" || /^https?:\/\/(www\.|web\.|m\.)?(facebook\.com|fb\.com)\//i.test(value),
    "Link Facebook phải bắt đầu bằng https://facebook.com/.",
  )
  .optional();

/** CapCut UID is deliberately absent: only admins change it (docs/01-scope.md M2). */
export const updateOwnProfileSchema = z.object({
  name: z.string().trim().min(1, "Hãy nhập họ tên.").max(80, "Họ tên tối đa 80 ký tự."),
  phone: optionalPhone,
  contactEmail,
  facebookUrl,
  capcutId: optionalCapcutId,
  birthDate: optionalBirthDate,
  region: optionalRegion,
});

export type UpdateOwnProfileInput = z.input<typeof updateOwnProfileSchema>;

const tiktokProfile = z
  .string()
  .trim()
  .max(300, "Link TikTok quá dài.")
  .refine((value) => value === "" || parseTikTokHandle(value) !== null, "Link TikTok không hợp lệ.")
  .optional();

const optionalAvatarFileId = z
  .string()
  .refine((value) => value === "" || z.uuid().safeParse(value).success, "Ảnh đại diện không hợp lệ.")
  .optional();

/** First-login onboarding: the member fills the fields admins cannot know. */
export const completeProfileSchema = z.object({
  name: z.string().trim().min(1, "Hãy nhập họ tên.").max(80, "Họ tên tối đa 80 ký tự."),
  phone: requiredPhone,
  capcutId: requiredCapcutId,
  capcutUid: requiredCapcutUid,
  birthDate: requiredBirthDate,
  region: requiredRegion,
  tiktok: tiktokProfile,
  contactEmail,
  facebookUrl,
  avatarFileId: optionalAvatarFileId,
});

export type CompleteProfileInput = z.input<typeof completeProfileSchema>;

export const addChannelSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(/^@?[A-Za-z0-9._]{2,24}$/, "Tên kênh chỉ gồm chữ, số, dấu chấm hoặc gạch dưới (2–24 ký tự)."),
});

export const removeChannelSchema = z.object({ id: z.uuid() });

export const syncChannelSchema = z.object({ id: z.uuid() });

export const setAvatarSchema = z.object({ fileId: z.uuid() });
