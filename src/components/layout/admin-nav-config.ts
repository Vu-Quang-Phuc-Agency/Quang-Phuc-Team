import {
  BookMarked,
  BookOpen,
  Clapperboard,
  ClipboardList,
  Download,
  Flag,
  Images,
  Layers,
  LayoutDashboard,
  ListChecks,
  MessagesSquare,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";

export type AdminNavItem = {
  href: Route;
  label: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
};

export type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

/** 🔒 Admin runs in its own shell — these links never render in the member navigation. */
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    label: "Tổng quan",
    items: [{ href: "/admin", label: "Bảng điều khiển", icon: LayoutDashboard }],
  },
  {
    label: "Nội dung",
    items: [
      { href: "/admin/lessons", label: "Bài học", icon: BookOpen },
      { href: "/admin/levels", label: "Lộ trình", icon: Layers },
      { href: "/admin/guides", label: "Hướng dẫn Edit", icon: Clapperboard },
      { href: "/admin/materials", label: "Tư liệu 9:16", icon: Images },
      { href: "/admin/articles", label: "Bài viết", icon: BookMarked },
      { href: "/admin/trends", label: "Duyệt xu hướng", icon: TrendingUp },
    ],
  },
  {
    label: "Vận hành",
    items: [
      { href: "/admin/members", label: "Thành viên", icon: Users },
      { href: "/admin/applications", label: "Hồ sơ đăng ký", icon: UserCheck },
      { href: "/admin/progress", label: "Tiến độ học", icon: ListChecks },
      { href: "/admin/tasks", label: "Giao việc", icon: ClipboardList },
      { href: "/admin/reports", label: "Báo lỗi", icon: Flag },
      { href: "/admin/feedback", label: "Góp ý", icon: MessagesSquare },
      { href: "/admin/downloads", label: "Nhật ký tải", icon: Download },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { href: "/admin/forms", label: "Biểu mẫu /thongtin", icon: SlidersHorizontal },
      { href: "/admin/settings", label: "Cài đặt", icon: Settings, ownerOnly: true },
    ],
  },
];

export function isAdminActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
