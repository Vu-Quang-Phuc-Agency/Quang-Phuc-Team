"use client";
import { Laptop, LogOut, ShieldCheck, Smartphone, Tablet, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { toast } from "@/components/ui/toaster";
import { formatDate, formatDateTime } from "@/lib/format";
import type { DeviceKind } from "@/lib/user-agent";
import { revokeMySession, revokeOtherSessions } from "../session-actions";
import type { MySession } from "../session-service";

const DEVICE_ICONS: Record<DeviceKind, LucideIcon> = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Laptop,
};

export function SessionList({ sessions }: { sessions: MySession[] }) {
  const router = useRouter();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const otherCount = sessions.filter((session) => !session.isCurrent).length;

  return (
    <>
      <Card className="p-0">
        <div className="flex items-start justify-between gap-3 px-4 py-4">
          <div>
            <h2 className="text-h3 font-semibold text-ink">Phiên đang hoạt động</h2>
            <p className="mt-0.5 text-caption text-muted">
              {sessions.length} thiết bị đang đăng nhập tài khoản của bạn.
            </p>
          </div>
          <Badge variant="brand">{sessions.length}</Badge>
        </div>

        <ul className="divide-y divide-line-soft border-t border-line-soft">
          {sessions.map((session) => {
            const Icon = DEVICE_ICONS[session.deviceKind];
            return (
              <li key={session.id} className="flex items-start gap-3 px-4 py-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-surface text-ink">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{session.deviceLabel}</p>
                    {session.isCurrent ? (
                      <Badge variant="success">
                        <ShieldCheck aria-hidden />
                        Thiết bị này
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-caption text-muted">
                    {session.ipAddress ? `IP ${session.ipAddress} · ` : ""}
                    Đăng nhập {formatDateTime(session.createdAt)}
                  </p>
                  <p className="text-caption text-muted">Hết hạn {formatDate(session.expiresAt)}</p>
                </div>
                {session.isCurrent ? null : (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Đăng xuất ${session.deviceLabel}`}
                    loading={revokingId === session.id}
                    disabled={revokingId !== null}
                    onClick={async () => {
                      setRevokingId(session.id);
                      const result = await revokeMySession({ id: session.id });
                      setRevokingId(null);
                      if (!result.ok) {
                        toast.error(result.error.message);
                        return;
                      }
                      toast.success("Đã đăng xuất thiết bị.");
                      router.refresh();
                    }}
                  >
                    <LogOut className="text-muted" aria-hidden />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>

        {otherCount === 0 ? (
          <p className="border-t border-line-soft px-4 py-3 text-caption text-muted">
            Chỉ có thiết bị này đang đăng nhập. Bạn đang an toàn.
          </p>
        ) : (
          <div className="border-t border-line-soft px-4 py-4">
            <Button variant="secondary" className="w-full" onClick={() => setConfirmOpen(true)}>
              <LogOut aria-hidden />
              Đăng xuất {otherCount} thiết bị khác
            </Button>
          </div>
        )}
      </Card>

      <ConfirmSheet
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Đăng xuất các thiết bị khác?"
        description="Tất cả thiết bị khác sẽ bị đăng xuất ngay. Thiết bị này vẫn giữ đăng nhập."
        confirmLabel="Đăng xuất thiết bị khác"
        onConfirm={async () => {
          const result = await revokeOtherSessions({});
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success("Đã đăng xuất các thiết bị khác.");
          router.refresh();
          return { ok: true };
        }}
      />
    </>
  );
}
