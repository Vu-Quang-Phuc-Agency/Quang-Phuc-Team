import { z } from "zod";

export const USERNAME_MAX = 32;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Tên đăng nhập có ít nhất 3 ký tự.")
  .max(USERNAME_MAX, `Tên đăng nhập tối đa ${USERNAME_MAX} ký tự.`)
  .regex(/^[a-z0-9._]+$/, "Chỉ dùng chữ không dấu, số, dấu chấm hoặc gạch dưới.");

/** "Nguyễn Đức An" → "nguyenducan". Leaves room for a numeric suffix. */
export function usernameBase(fullName: string): string {
  const base = fullName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, USERNAME_MAX - 4);
  return base.length >= 3 ? base : `creator${base}`;
}

/** Adds 2, 3, 4… until the name is free. */
export function suggestUsername(fullName: string, taken: ReadonlySet<string>): string {
  const base = usernameBase(fullName);
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}${suffix}`)) suffix += 1;
  return `${base}${suffix}`;
}
