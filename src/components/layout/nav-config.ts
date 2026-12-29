import {
  BookMarked,
  Clapperboard,
  Download,
  Heart,
  House,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  Sparkles,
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
  { href: "/guides", label: "Hướng dẫn Edit", shortLabel: "Hướng dẫn", icon: Clapperboard },
  { href: "/trends", label: "Xu hướng", shortLabel: "Trend", icon: TrendingUp },
  { href: "/download", label: "Tải xuống", shortLabel: "Tải", icon: Download },
  { href: "/profile", label: "Hồ sơ của tôi", shortLabel: "Tôi", icon: UserRound },
];

/** The desktop sidebar lists /guides and /trends under the library group instead. */
export const SIDEBAR_MAIN_NAV: NavItem[] = [
  ...MAIN_NAV.filter((item) => item.href !== "/trends" && item.href !== "/guides"),
  { href: "/ai", label: "Trợ lý AI", icon: Sparkles },
  { href: "/templates", label: "Mẫu CapCut", icon: LayoutTemplate },
];

/** Shared library modules — desktop sidebar group + home shortcuts + global search. */
export const LIBRARY_NAV: NavItem[] = [
  { href: "/guides", label: "Hướng dẫn Edit", icon: Clapperboard },
  { href: "/materials", label: "Kho tư liệu", icon: Images },
  { href: "/materials/yeu-thich", label: "Ảnh yêu thích", icon: Heart },
  { href: "/articles", label: "Tư liệu quý", icon: BookMarked },
  { href: "/trends", label: "Trend xu hướng", icon: TrendingUp },
];

/** Extra desktop sidebar entry for accounts that can reach the management area. */
export const ADMIN_NAV: NavItem[] = [{ href: "/admin", label: "Trang quản trị", icon: LayoutDashboard }];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
