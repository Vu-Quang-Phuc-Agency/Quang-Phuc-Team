import { NotificationBell } from "@/features/notifications/components/notification-bell";
import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/copy";
import { BottomNav } from "./bottom-nav";
import { RealtimeBridge } from "./realtime-bridge";
import { Sidebar } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

export type ShellUser = { name: string; image?: string | null; roleLabel: string };

/** Mobile: glass top bar + floating tab bar. Desktop (≥1024px): 240px glass sidebar, content max 1200px. */
export function AppShell({
  user,
  isAdmin,
  isOwner,
  children,
}: {
  user: ShellUser;
  isAdmin: boolean;
  isOwner: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-dvh">
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 size-80 rounded-full bg-accent-cyan/25 blur-3xl" />
        <div className="absolute top-1/3 -right-28 size-96 rounded-full bg-accent-violet/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-80 rounded-full bg-accent-pink/15 blur-3xl" />
      </div>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-overlay focus:ring-4 focus:ring-brand/30 focus:outline-none"
      >
        Bỏ qua tới nội dung
      </a>
      <Sidebar user={user} isAdmin={isAdmin} isOwner={isOwner} />
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-glass-line glass-strong px-4 lg:hidden">
        <span className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xs bg-linear-to-br from-accent-cyan to-brand text-caption font-bold text-night shadow-soft">
            QP
          </span>
          <span className="font-bold text-ink">{APP_NAME}</span>
        </span>
        <span className="flex items-center gap-2">
          <ThemeToggle />
          <NotificationBell />
        </span>
      </header>
      <main id="main-content" tabIndex={-1} className="relative z-10 pb-32 outline-none lg:pb-12 lg:pl-60">
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-4 md:px-6 lg:pt-8">{children}</div>
      </main>
      <BottomNav />
      <RealtimeBridge />
    </div>
  );
}
