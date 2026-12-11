import { House } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { NotificationBellLoader } from "@/features/notifications/components/notification-bell-loader";
import { AdminMobileMenu } from "./admin-mobile-menu";
import { AdminSidebar } from "./admin-sidebar";
import type { ShellUser } from "./app-shell";
import { GlobalSearch } from "./global-search";
import { RealtimeBridge } from "./realtime-bridge";
import { RouteTransition } from "./route-transition";
import { ThemeToggle } from "./theme-toggle";

/** Dedicated admin shell — no member tab bar and no member navigation mixed in. */
export function AdminShell({ user, isOwner, children }: { user: ShellUser; isOwner: boolean; children: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-overlay focus:ring-4 focus:ring-brand/30 focus:outline-none"
      >
        Bỏ qua tới nội dung
      </a>

      <AdminSidebar user={user} isOwner={isOwner} />

      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-line bg-card lg:left-60 lg:bg-card/95 lg:backdrop-blur-md">
        <div className="flex h-full w-full items-center gap-2 px-4 md:px-6 lg:gap-4 lg:px-8">
          <AdminMobileMenu isOwner={isOwner} />

          <Link
            href="/admin"
            className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
          >
            <BrandMark size="sm" className="size-9" />
            <span className="hidden text-sm font-bold text-ink sm:block">Quản trị</span>
          </Link>

          <div className="flex min-w-0 flex-1 items-center lg:flex-none">
            <GlobalSearch scope="admin" isOwner={isOwner} />
          </div>

          <div className="ml-auto flex items-center gap-1.5 md:gap-2">
            <Link
              href="/overview"
              aria-label="Về trang thành viên"
              title="Về trang thành viên"
              className="hidden h-10 items-center gap-2 rounded-full border border-line bg-card px-3 text-sm font-semibold text-ink transition-colors hover:border-brand/30 hover:bg-card-soft focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none sm:flex"
            >
              <House className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
              <span className="hidden md:inline">Trang thành viên</span>
            </Link>
            <NotificationBellLoader userId={user.id} />
            <ThemeToggle />
            <Link
              href="/profile"
              aria-label="Mở hồ sơ của tôi"
              className="ml-0.5 flex items-center gap-2 rounded-full border border-line bg-card p-1 transition-colors hover:border-brand/30 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              <Avatar name={user.name} src={user.image} size={32} />
              <span className="hidden max-w-28 truncate pr-1 text-caption font-semibold text-ink lg:block">
                {user.name}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="relative z-10 pt-16 pb-12 outline-none lg:pl-60">
        <div className="w-full px-4 py-5 md:px-6 lg:px-8 lg:py-8">
          <RouteTransition>{children}</RouteTransition>
        </div>
      </main>
      <RealtimeBridge />
    </div>
  );
}
