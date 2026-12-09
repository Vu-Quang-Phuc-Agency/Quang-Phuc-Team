"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { APP_NAME, COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { ADMIN_NAV, isActive, MAIN_NAV, type NavItem } from "./nav-config";
import type { ShellUser } from "./app-shell";
import { ThemeToggle } from "./theme-toggle";

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-full px-3 text-sm font-semibold transition-all duration-150 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.99]",
        active ? "bg-brand-tint text-brand-ink shadow-soft" : "text-body hover:bg-card-soft",
      )}
    >
      <Icon className={cn("size-5", active ? "text-brand-ink" : "text-muted")} strokeWidth={1.75} aria-hidden />
      {item.label}
    </Link>
  );
}

export function Sidebar({ user, isAdmin, isOwner }: { user: ShellUser; isAdmin: boolean; isOwner: boolean }) {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-glass-line glass-strong lg:flex">
      <div className="flex h-16 items-center gap-2.5 px-4">
        <span className="flex size-9 items-center justify-center rounded-xs bg-linear-to-br from-accent-cyan to-brand text-caption font-bold text-night shadow-soft">
          QP
        </span>
        <span className="font-bold text-ink">{APP_NAME}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle className="size-9" />
          <NotificationBell />
        </div>
      </div>
      <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
        {MAIN_NAV.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}
        {isAdmin ? (
          <>
            <p className="mt-6 mb-1 px-3 text-caption font-semibold tracking-wide text-muted">{COPY.admin}</p>
            {ADMIN_NAV.filter((item) => !item.ownerOnly || isOwner).map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </>
        ) : null}
      </nav>
      <Link
        href="/toi"
        className="m-3 flex items-center gap-3 rounded-md border border-glass-line bg-card-soft p-3 transition-colors hover:bg-card-hover focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.99]"
      >
        <Avatar name={user.name} src={user.image} size={32} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
          <p className="truncate text-caption text-muted">{user.roleLabel}</p>
        </div>
      </Link>
    </aside>
  );
}
