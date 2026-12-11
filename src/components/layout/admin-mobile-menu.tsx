"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_GROUPS, isAdminActive } from "./admin-nav-config";

export function AdminMobileMenu({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title="Quản trị"
      description="Chọn khu vực quản trị bạn muốn mở."
      trigger={
        <button
          type="button"
          aria-label="Mở menu quản trị"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink transition-transform focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:scale-95 lg:hidden"
        >
          <Menu className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      }
    >
      <nav aria-label="Điều hướng quản trị" className="flex flex-col gap-5">
        {ADMIN_NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => !item.ownerOnly || isOwner);
          if (items.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="mb-1.5 px-2 text-caption font-semibold text-muted">{group.label}</p>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = isAdminActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-md px-2 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none",
                        active ? "bg-brand-tint font-semibold text-brand-ink" : "text-body active:bg-surface",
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
      <Link
        href="/overview"
        onClick={() => setOpen(false)}
        className="mt-5 flex min-h-11 items-center gap-2.5 rounded-md border border-line bg-card-soft px-3 text-sm font-medium text-body transition-colors focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:bg-surface"
      >
        <ArrowLeft className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
        Về trang thành viên
      </Link>
    </Sheet>
  );
}
