import { LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/features/auth/components/brand-mark";

const NAV_LINKS = [
  { href: "#capcut-la-gi", label: "CapCut là gì" },
  { href: "#gia-nhap-team", label: "Team AGC" },
  { href: "#tinh-nang", label: "Tính năng" },
  { href: "#quy-trinh", label: "Quy trình" },
  { href: "#so-sanh", label: "So sánh" },
  { href: "#faq", label: "Hỏi đáp" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-8">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <BrandMark size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm leading-tight font-bold tracking-[-0.01em] text-ink sm:text-[15px]">
              <span className="sm:hidden">Quang Phúc</span>
              <span className="hidden sm:inline">Agency Quang Phúc</span>
            </span>
            <span className="mt-0.5 hidden text-[9px] font-semibold tracking-[0.2em] text-muted uppercase sm:block">
              Manage · Create · Grow
            </span>
          </span>
        </Link>

        <nav aria-label="Điều hướng trang chủ" className="ml-auto hidden items-center gap-1 xl:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 xl:ml-2">
          <ThemeToggle className="size-9 border-0 bg-transparent shadow-none" />
          {signedIn ? (
            <Button asChild size="sm" className="h-10 px-4">
              <Link href="/overview">
                Vào ứng dụng
                <LogIn className="hidden sm:block" aria-hidden />
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" className="h-10 px-4">
              <Link href="/thongtin">
                <span className="sm:hidden">Team</span>
                <span className="hidden sm:inline">Gia nhập team</span>
                <UserPlus className="hidden sm:block" aria-hidden />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
