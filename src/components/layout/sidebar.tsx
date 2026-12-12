"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { APP_NAME } from "@/lib/copy";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, isActive, LIBRARY_NAV, SIDEBAR_MAIN_NAV, type NavItem } from "./nav-config";
import type { ShellUser } from "./app-shell";

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none",
        active ? "bg-brand-tint font-semibold text-brand-ink" : "text-body hover:bg-surface hover:text-ink",
      )}
    >
      <Icon className={cn("size-5", active ? "text-brand-ink" : "text-muted")} strokeWidth={1.75} aria-hidden />
      {item.label}
    </Link>
  );
}

export function Sidebar({ user }: { user: ShellUser }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-card lg:flex">
      <div className="flex h-16 items-center gap-2.5 px-4">
        <BrandMark size="sm" className="size-9" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink">{APP_NAME}</span>
          <span className="block truncate text-caption text-muted">Học · Phát triển</span>
        </span>
      </div>

      <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col overflow-y-auto px-3 py-3">
        <p className="mb-1.5 px-3 text-caption font-semibold text-muted">Cá nhân</p>
        <div className="flex flex-col gap-0.5">
          {SIDEBAR_MAIN_NAV.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>

        <p className="mt-5 mb-1.5 px-3 text-caption font-semibold text-muted">Thư viện</p>
        <div className="flex flex-col gap-0.5">
          {LIBRARY_NAV.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>

        {user.isAdmin ? (
          <>
            <p className="mt-5 mb-1.5 px-3 text-caption font-semibold text-muted">Quản trị</p>
            <div className="flex flex-col gap-0.5">
              {ADMIN_NAV.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </div>
          </>
        ) : null}
      </nav>

      <div className="m-3 rounded-md border border-line bg-card-soft p-2">
        <Link
          href="/profile"
          className="flex min-w-0 items-center gap-2.5 rounded-sm p-1 transition-colors hover:bg-card focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <Avatar name={user.name} src={user.image} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
            <span className="block truncate text-caption text-muted">{user.roleLabel}</span>
          </span>
        </Link>
      </div>
    </aside>
  );
}
