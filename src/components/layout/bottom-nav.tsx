"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isActive, MAIN_NAV } from "./nav-config";

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-md items-center gap-1 rounded-full border border-glass-line glass-strong p-1.5 shadow-float">
        {MAIN_NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-caption font-semibold transition-all duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.97]",
                  active ? "bg-brand-tint text-brand-ink shadow-soft" : "text-muted active:bg-surface/70",
                )}
              >
                <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
