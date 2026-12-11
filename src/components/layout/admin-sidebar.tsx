"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { APP_NAME } from "@/lib/copy";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_GROUPS, isAdminActive } from "./admin-nav-config";
import type { ShellUser } from "./app-shell";

export function AdminSidebar({ user, isOwner }: { user: ShellUser; isOwner: boolean }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-card lg:flex">
      <Link
        href="/admin"
        className="flex h-16 items-center gap-2.5 px-4 transition-colors hover:bg-card-soft focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
      >
        <BrandMark size="sm" className="size-9" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink">Không gian quản trị</span>
          <span className="block truncate text-caption text-muted">{APP_NAME}</span>
        </span>
      </Link>

      <nav aria-label="Điều hướng quản trị" className="flex flex-1 flex-col overflow-y-auto px-3 py-3">
        {ADMIN_NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => !item.ownerOnly || isOwner);
          if (items.length === 0) return null;
          return (
            <div key={group.label} className="mb-4 last:mb-0">
              <p className="mb-1.5 px-3 text-caption font-semibold text-muted">{group.label}</p>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isAdminActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none",
                        active
                          ? "bg-brand-tint font-semibold text-brand-ink"
                          : "text-body hover:bg-surface hover:text-ink",
                      )}
                    >
                      <Icon
                        className={cn("size-5", active ? "text-brand-ink" : "text-muted")}
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="m-3 flex flex-col gap-1 rounded-md border border-line bg-card-soft p-2">
        <div className="flex items-center gap-2.5 rounded-sm p-1">
          <Avatar name={user.name} src={user.image} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
            <span className="block truncate text-caption text-muted">{user.roleLabel}</span>
          </span>
        </div>
        <Link
          href="/overview"
          className="flex h-10 items-center gap-2.5 rounded-sm px-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
          Về trang thành viên
        </Link>
      </div>
    </aside>
  );
}
