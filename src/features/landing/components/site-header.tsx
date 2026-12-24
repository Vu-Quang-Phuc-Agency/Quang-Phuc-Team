import { LogIn } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/features/auth/components/brand-mark";
import { LANDING_CONTAINER, LANDING_NAV } from "./landing-layout";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line glass">
      <div className={`${LANDING_CONTAINER} flex h-16 items-center gap-6`}>
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <BrandMark size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm leading-tight font-bold text-ink sm:text-base">
              <span className="sm:hidden">Quang Phúc</span>
              <span className="hidden sm:inline">Agency Quang Phúc</span>
            </span>
            <span className="hidden text-caption text-muted sm:block">Nhà sáng tạo mẫu CapCut</span>
          </span>
        </Link>

        <nav aria-label="Mục trên trang" className="ml-auto hidden items-center gap-1 lg:flex">
          {LANDING_NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <Button asChild size="sm" variant="secondary" className="ml-auto lg:ml-0">
          <Link href={signedIn ? "/overview" : "/login"}>
            {signedIn ? "Vào ứng dụng" : "Đăng nhập"}
            <LogIn aria-hidden />
          </Link>
        </Button>
      </div>
    </header>
  );
}
