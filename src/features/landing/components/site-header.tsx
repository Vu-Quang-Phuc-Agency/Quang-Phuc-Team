import { LogIn } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/features/auth/components/brand-mark";

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-card">
      <div className="mx-auto flex h-16 w-full max-w-2xl items-center gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          <BrandMark size="sm" />
          <span className="truncate text-sm font-bold text-ink sm:text-base">
            <span className="sm:hidden">Quang Phúc</span>
            <span className="hidden sm:inline">Agency Quang Phúc</span>
          </span>
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <ThemeToggle className="size-9 border-0 bg-transparent shadow-none" />
          <Button asChild size="sm" variant="ghost">
            <Link href={signedIn ? "/overview" : "/login"}>
              {signedIn ? "Vào ứng dụng" : "Đăng nhập"}
              <LogIn aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
