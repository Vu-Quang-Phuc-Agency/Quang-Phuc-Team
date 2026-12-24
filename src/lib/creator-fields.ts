/** 🔒 Shared rules for creator identity fields — one definition for every form (docs/01-scope.md §9.3). */
import { z } from "zod";
import { toDateInputValue } from "@/lib/format";

export const CREATOR_REGIONS = ["north", "central", "south"] as const;
export type CreatorRegion = (typeof CREATOR_REGIONS)[number];

export const REGION_LABELS: Record<CreatorRegion, string> = {
  north: "Miền Bắc",
  central: "Miền Trung",
  south: "Miền Nam",
};

export const CAPCUT_UID_HELP_URL = "https://www.capcut.com/vi-vn/help/uid-and-did-in-capcut";

/** "+84 912.345.678" → "0912345678", so the same number always has one stored form. */
export function normalizePhone(value: string): string {
  const compact = value.trim().replace(/[\s().-]/g, "");
  return compact.replace(/^(?:\+84|0084|84)0?(?=\d{9}$)/, "0");
}

const VN_MOBILE = /^0[35789]\d{8}$/;
const PHONE_MESSAGE = "Số điện thoại chưa đúng (vd: 0912345678).";

export const requiredPhone = z
  .string()
  .trim()
  .min(1, "Hãy nhập số điện thoại.")
  .max(20, "Số điện thoại quá dài.")
  .transform(normalizePhone)
  .refine((value) => VN_MOBILE.test(value), PHONE_MESSAGE);

export const optionalPhone = z
  .string()
  .trim()
  .max(20, "Số điện thoại quá dài.")
  .transform(normalizePhone)
  .refine((value) => value === "" || VN_MOBILE.test(value), PHONE_MESSAGE)
  .optional();

const capcutIdBase = z
  .string()
  .trim()
  .max(50, "CapCut ID tối đa 50 ký tự.")
  .regex(/^[A-Za-z0-9@._-]*$/, "CapCut ID chỉ gồm chữ, số, @, dấu chấm, gạch dưới hoặc gạch ngang.");

export const requiredCapcutId = capcutIdBase.min(1, "Hãy nhập CapCut ID.");
export const optionalCapcutId = capcutIdBase.optional();

/** Always text: UIDs have up to ~19 digits and would lose precision as a number. */
const capcutUidBase = z
  .string()
  .trim()
  .max(30, "CapCut UID tối đa 30 chữ số.")
  .regex(/^\d*$/, "CapCut UID chỉ gồm chữ số.");

export const requiredCapcutUid = capcutUidBase.min(1, "Hãy nhập CapCut UID.");
export const optionalCapcutUid = capcutUidBase.optional();

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isBirthDate(value: string): boolean {
  return isRealDate(value) && value >= "1900-01-01" && value <= toDateInputValue(new Date());
}

const BIRTH_DATE_MESSAGE = "Ngày sinh không hợp lệ.";

export const requiredBirthDate = z
  .string()
  .trim()
  .min(1, "Hãy chọn ngày sinh.")
  .refine((value) => value === "" || isBirthDate(value), BIRTH_DATE_MESSAGE);

export const optionalBirthDate = z
  .string()
  .trim()
  .refine((value) => value === "" || isBirthDate(value), BIRTH_DATE_MESSAGE)
  .optional();

export const requiredRegion = z.enum(CREATOR_REGIONS, "Hãy chọn khu vực đang ở.");
export const optionalRegion = z.union([z.literal(""), z.enum(CREATOR_REGIONS)]).optional();

export function isCreatorRegion(value: unknown): value is CreatorRegion {
  return (CREATOR_REGIONS as readonly unknown[]).includes(value);
}

export const regionLabel = (value: string | null | undefined) => (isCreatorRegion(value) ? REGION_LABELS[value] : null);

/** "2003-05-21" → "21/05/2003". A birth date has no timezone, so it is never parsed as an instant. */
export const formatBirthDate = (value: string) => value.split("-").reverse().join("/");
