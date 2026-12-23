import {
  BookMarked,
  BookOpen,
  Clapperboard,
  Download,
  Heart,
  House,
  Images,
  LayoutDashboard,
  TrendingUp,
  type LucideIcon,
  UserRound,
} from "lucide-react";

import type { Route } from "next";

export type NavItem = {
  href: Route;
  label: string;
  /** Mobile tab bar keeps labels short; sidebar uses the full label. */
  shortLabel?: string;
  icon: LucideIcon;
};

/** 🔒 Bottom nav — exactly 5 tabs (docs/02-design-system.md §5). */
export const MAIN_NAV: NavItem[] = [
  { href: "/overview", label: "Trang chủ", icon: House },
  { href: "/learn", label: "Học tập", shortLabel: "Học", icon: BookOpen },
  { href: "/trends", label: "Xu hướng", shortLabel: "Trend", icon: TrendingUp },
  { href: "/download", label: "Tải xuống", shortLabel: "Tải", icon: Download },
  { href: "/profile", label: "Hồ sơ của tôi", shortLabel: "Tôi", icon: UserRound },
];

export const SIDEBAR_MAIN_NAV: NavItem[] = MAIN_NAV.filter((item) => item.href !== "/trends" && item.href !== "/learn");

/** Shared library modules — desktop sidebar group + home shortcuts + global search. */
export const LIBRARY_NAV: NavItem[] = [
  { href: "/guides", label: "Hướng dẫn Edit", icon: Clapperboard },
  { href: "/materials", label: "Kho tư liệu", icon: Images },
  { href: "/materials/yeu-thich", label: "Ảnh yêu thích", icon: Heart },
  { href: "/articles", label: "Mẹo hay & xử lý lỗi", icon: BookMarked },
  { href: "/trends", label: "Trend xu hướng", icon: TrendingUp },
];

/** Extra desktop sidebar entry for accounts that can reach the management area. */
export const ADMIN_NAV: NavItem[] = [{ href: "/admin", label: "Trang quản trị", icon: LayoutDashboard }];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
