import {
  BookMarked,
  Clapperboard,
  Download,
  Flag,
  HardDrive,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  Megaphone,
  MessagesSquare,
  Settings,
  SlidersHorizontal,
  UserCheck,
  Users,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";

export type AdminNavItem = {
  href: Route;
  label: string;
  icon: LucideIcon;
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
      { href: "/admin/guides", label: "Hướng dẫn Edit", icon: Clapperboard },
      { href: "/admin/materials", label: "Kho tư liệu", icon: Images },
      { href: "/admin/articles", label: "Tư liệu quý", icon: BookMarked },
      { href: "/admin/trends", label: "Trend xu hướng", icon: TrendingUp },
    ],
  },
  {
    label: "Vận hành",
    items: [
      { href: "/admin/members", label: "Thành viên", icon: Users },
      { href: "/admin/applications", label: "Hồ sơ đăng ký", icon: UserCheck },
      { href: "/admin/templates", label: "Mẫu CapCut", icon: LayoutTemplate },
      { href: "/admin/reports", label: "Báo lỗi", icon: Flag },
      { href: "/admin/feedback", label: "Góp ý", icon: MessagesSquare },
      { href: "/admin/downloads", label: "Nhật ký tải", icon: Download },
      { href: "/admin/announcements", label: "Thông báo cho team", icon: Megaphone },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { href: "/admin/system", label: "Hệ thống & dữ liệu", icon: HardDrive },
      { href: "/admin/forms", label: "Biểu mẫu /thongtin", icon: SlidersHorizontal },
      { href: "/admin/settings", label: "Cài đặt", icon: Settings },
    ],
  },
];

export function isAdminActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
