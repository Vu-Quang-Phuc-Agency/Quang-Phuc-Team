import { NotificationBellLoader } from "@/features/notifications/components/notification-bell-loader";
import { LayoutDashboard } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { APP_NAME } from "@/lib/copy";
import { BottomNav } from "./bottom-nav";
import { GlobalSearch } from "./global-search";
import { RealtimeBridge } from "./realtime-bridge";
import { Sidebar } from "./sidebar";
import { RouteTransition } from "./route-transition";
import { ThemeToggle } from "./theme-toggle";

export type ShellUser = {
  id: string;
  name: string;
  image?: string | null;
  roleLabel: string;
  isAdmin?: boolean;
};

/** Mobile: white top bar + floating tab bar. Desktop (≥1024px): 240px sidebar + 64px search bar. */
export function AppShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-overlay focus:ring-4 focus:ring-brand/30 focus:outline-none"
      >
        Bỏ qua tới nội dung
      </a>

      <Sidebar user={user} />

      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-line bg-card lg:left-60 lg:bg-card/95 lg:backdrop-blur-md">
        <div className="flex h-full w-full items-center gap-2 px-4 md:px-6 lg:gap-4 lg:px-8">
          <Link
            href="/overview"
            className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none lg:hidden"
          >
            <BrandMark size="sm" className="size-9" />
            <span className="hidden text-sm font-bold text-ink sm:block">{APP_NAME}</span>
          </Link>

          <div className="flex min-w-0 flex-1 items-center lg:flex-none">
            <GlobalSearch />
          </div>

          <div className="ml-auto flex items-center gap-1.5 md:gap-2">
            {user.isAdmin ? (
              <Link
                href="/admin"
                aria-label="Mở trang quản trị"
                title="Trang quản trị"
                className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-ink transition-transform focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-95"
              >
                <LayoutDashboard className="size-5" strokeWidth={1.75} aria-hidden />
              </Link>
            ) : null}
            <NotificationBellLoader userId={user.id} />
            <ThemeToggle />
            <Link
              href="/profile"
              aria-label="Mở hồ sơ của tôi"
              className="ml-0.5 hidden items-center gap-2 rounded-full border border-line bg-card py-1 pr-2 pl-1 transition-colors hover:border-brand/30 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none lg:flex"
            >
              <Avatar name={user.name} src={user.image} size={32} />
              <span className="max-w-28 truncate text-caption font-semibold text-ink">{user.name}</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="relative z-10 pt-16 pb-32 outline-none lg:pb-12 lg:pl-60">
        <div className="w-full px-4 py-5 md:px-6 lg:px-8 lg:py-8">
          <RouteTransition>{children}</RouteTransition>
        </div>
      </main>
      <BottomNav />
      <RealtimeBridge />
    </div>
  );
}
