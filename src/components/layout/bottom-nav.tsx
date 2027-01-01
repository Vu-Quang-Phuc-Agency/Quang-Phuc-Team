"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isActive, MAIN_NAV, type NavItem } from "./nav-config";

/** Lights up as soon as the tab is touched, before its page has arrived. */
function Tab({ item, active }: { item: NavItem; active: boolean }) {
  const { pending } = useLinkStatus();
  const lit = active || pending;
  const Icon = item.icon;
  return (
    <>
      <span
        className={cn(
          "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150",
          lit ? "bg-brand-tint-strong text-brand-ink" : "text-muted",
          pending && "animate-pulse",
        )}
      >
        <Icon className="size-5" strokeWidth={lit ? 2.25 : 1.75} aria-hidden />
      </span>
      <span
        className={cn(
          "text-caption whitespace-nowrap transition-colors duration-150",
          lit ? "font-semibold text-brand-ink" : "font-medium text-muted",
        )}
      >
        {item.shortLabel ?? item.label}
      </span>
    </>
  );
}

/** 🔒 Docked tab bar, exactly 5 tabs (docs/02-design-system.md §5). */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card-soft pb-safe lg:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-xl items-stretch px-1">
        {MAIN_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="flex h-full flex-col items-center justify-center gap-1 rounded-md focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:opacity-80"
              >
                <Tab item={item} active={active} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
