/**
 * 🔒 Permission matrix — mirrors docs/01-scope.md §3 exactly.
 * UI uses `can()` to show/hide; the server ALWAYS re-checks via lib/action.ts.
 */
import type { UserRole } from "@/db/schema";

export const PERMISSIONS = [
  "trend:read",
  "trend:approve",
  "download:use",
  "download:view_all",
  "profile:edit_own",
  "member:manage",
  "system:settings",
  "template:submit",
  "template:manage",
  "guide:read",
  "guide:write",
  "material:read",
  "material:write",
  "article:read",
  "article:write",
  "report:create",
  "report:manage",
  "application:manage",
  "feedback:manage",
  "form:manage",
  "download:manage",
  "notification:send",
  "ai:use",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const MEMBER: Permission[] = [
  "trend:read",
  "download:use",
  "profile:edit_own",
  "template:submit",
  "guide:read",
  "material:read",
  "article:read",
  "report:create",
  "ai:use",
];

const ADMIN: Permission[] = [
  ...MEMBER,
  "trend:approve",
  "download:view_all",
  "member:manage",
  "template:manage",
  "guide:write",
  "material:write",
  "article:write",
  "report:manage",
  "application:manage",
  "feedback:manage",
  "form:manage",
  "system:settings",
  "download:manage",
  "notification:send",
];

/** 🔒 Two roles only (docs/01-scope.md §3): every admin has full rights. */
export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  admin: new Set(ADMIN),
  member: new Set(MEMBER),
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  member: "Thành viên",
};

export function isRole(value: unknown): value is UserRole {
  return value === "admin" || value === "member";
}

export function can(user: { role?: string | null } | null | undefined, permission: Permission): boolean {
  if (!user || !isRole(user.role)) return false;
  return ROLE_PERMISSIONS[user.role].has(permission);
}

const CONTENT_WRITE_PERMISSIONS = ["guide:write", "material:write", "article:write", "trend:approve"] as const;

/** Anyone who edits some kind of content may upload files for it. */
export function canUploadContent(user: Parameters<typeof can>[0]): boolean {
  return CONTENT_WRITE_PERMISSIONS.some((permission) => can(user, permission));
}
