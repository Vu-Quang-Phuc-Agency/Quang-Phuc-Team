import { ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { APP_NAME } from "@/lib/copy";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-32 size-[28rem] rounded-full bg-accent-cyan/30 blur-3xl" />
        <div className="absolute top-1/4 -right-32 size-[26rem] rounded-full bg-accent-violet/25 blur-3xl" />
        <div className="absolute -bottom-32 left-1/4 size-[24rem] rounded-full bg-accent-pink/20 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3">
          <span className="flex size-14 items-center justify-center rounded-lg bg-linear-to-br from-accent-cyan to-brand text-h3 font-bold text-night shadow-glow">
            QP
          </span>
          <div className="text-center">
            <p className="text-h3 font-bold text-ink">{APP_NAME}</p>
            <p className="text-caption font-medium text-muted">Cổng nội bộ của team</p>
          </div>
        </div>
        <div className="rounded-2xl border border-glass-line glass-strong p-6 shadow-overlay">{children}</div>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-caption text-muted">
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          Chỉ thành viên được cấp tài khoản mới có thể truy cập.
        </p>
      </div>
    </main>
  );
}
