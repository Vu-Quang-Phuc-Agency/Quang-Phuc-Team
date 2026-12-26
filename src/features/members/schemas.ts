import { z } from "zod";
import {
  optionalBirthDate,
  optionalCapcutId,
  optionalCapcutUid,
  optionalPhone,
  optionalRegion,
} from "@/lib/creator-fields";
import { usernameSchema } from "@/lib/username";

export const MEMBER_STATUSES = ["active", "paused", "left"] as const;
/** "active" means not locked; work status (paused / left) shows on each row instead. */
export const LIST_FILTERS = ["all", "active", "banned"] as const;
export const MEMBER_SORTS = ["name", "newest", "online"] as const;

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

export const createMemberSchema = z.object({
  username: usernameSchema,
  name: z.string().trim().max(80, "Họ tên tối đa 80 ký tự.").optional(),
  phone: optionalPhone,
  contactEmail,
  facebookUrl,
  capcutId: optionalCapcutId,
  capcutUid: optionalCapcutUid,
  birthDate: optionalBirthDate,
  region: optionalRegion,
  role: z.enum(["member", "admin"]).default("member"),
});
export type CreateMemberInput = z.input<typeof createMemberSchema>;

export const BULK_MEMBER_LIMIT = 50;

export const bulkCreateMembersSchema = z.object({
  rows: z
    .array(
      z.object({
        username: z.string().trim().min(1, "Thiếu tên đăng nhập.").max(64),
        name: z.string().trim().max(80).optional(),
        phone: z.string().trim().max(20).optional(),
      }),
    )
    .min(1, "Dán ít nhất một tài khoản.")
    .max(BULK_MEMBER_LIMIT, `Mỗi lần tạo tối đa ${BULK_MEMBER_LIMIT} tài khoản.`),
});
export type BulkCreateMembersInput = z.input<typeof bulkCreateMembersSchema>;

export const listMembersSchema = z.object({
  q: z.string().trim().max(60).optional(),
  filter: z.enum(LIST_FILTERS).default("all"),
  sort: z.enum(MEMBER_SORTS).default("name"),
});

export const memberIdSchema = z.object({ id: z.uuid() });

export const updateMemberSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, "Hãy nhập họ tên.").max(80).optional(),
  phone: optionalPhone,
  contactEmail,
  facebookUrl,
  capcutId: optionalCapcutId,
  capcutUid: optionalCapcutUid,
  birthDate: optionalBirthDate,
  region: optionalRegion,
  joinedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày vào team không hợp lệ.")
    .optional(),
  status: z.enum(MEMBER_STATUSES).optional(),
  adminNote: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự.").optional(),
});
export type UpdateMemberInput = z.input<typeof updateMemberSchema>;

export const setBannedSchema = z.object({ id: z.uuid(), banned: z.boolean() });
export const setRoleSchema = z.object({ id: z.uuid(), role: z.enum(["admin", "member"]) });

const channelUsername = z
  .string()
  .trim()
  .regex(/^@?[A-Za-z0-9._]{2,24}$/, "Tên kênh chỉ gồm chữ, số, dấu chấm hoặc gạch dưới (2–24 ký tự).");

export const addMemberChannelSchema = z.object({
  userId: z.uuid(),
  username: channelUsername,
});

export const removeMemberChannelSchema = z.object({
  userId: z.uuid(),
  channelId: z.uuid(),
});

export const syncMemberChannelSchema = z.object({
  userId: z.uuid(),
  channelId: z.uuid(),
});

export const setMemberAvatarSchema = z.object({ id: z.uuid(), fileId: z.uuid() });
