import { ChevronRight, KeyRound, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { SessionList } from "@/features/auth/components/session-list";
import { getMySessions } from "@/features/auth/session-service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thiết bị & phiên đăng nhập" };

const rowClass = "flex min-h-14 items-center gap-3 px-4 text-ink transition-colors active:bg-surface/70";

export default async function SecurityPage() {
  await requireUser();
  const sessions = await getMySessions();

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Thiết bị & phiên đăng nhập"
        description="Xem và quản lý những nơi tài khoản của bạn đang đăng nhập."
      />

      <SessionList sessions={sessions} />

      <div className="flex gap-3 rounded-md bg-warning-tint px-4 py-3 text-warning-ink">
        <ShieldAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
        <div className="text-sm">
          <p className="font-semibold">Thấy thiết bị lạ?</p>
          <p className="mt-0.5">Đăng xuất thiết bị đó ngay, sau đó đổi mật khẩu để bảo vệ tài khoản.</p>
        </div>
      </div>

      <Card className="overflow-hidden p-0">
        <Link href="/change-password" className={rowClass}>
          <span className="flex size-9 items-center justify-center rounded-xs bg-surface text-ink">
            <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Đổi mật khẩu</span>
            <span className="block text-caption text-muted">Nên đổi định kỳ hoặc khi nghi ngờ lộ mật khẩu.</span>
          </span>
          <ChevronRight className="size-5 text-muted" aria-hidden />
        </Link>
      </Card>
    </div>
  );
}
