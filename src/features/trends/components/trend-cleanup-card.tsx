"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatBytes, formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { getTrendCleanupAction, purgeOldTrendsAction, setTrendAutoCleanupAction } from "../actions";

/** Shows what would be cleaned before anything is deleted (docs/01-scope.md §16). */
export function TrendCleanupCard() {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<"purge" | "auto" | null>(null);
  const [saving, setSaving] = useState(false);
  const cleanup = useQuery({
    queryKey: ["trend-queue", "cleanup"],
    queryFn: async () => unwrap(await getTrendCleanupAction({})),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["trend-queue"] });

  async function setAuto(enabled: boolean) {
    setSaving(true);
    const result = await setTrendAutoCleanupAction({ enabled });
    setSaving(false);
    if (!result.ok) return { ok: false as const, message: result.error.message };
    toast.success(enabled ? "Đã bật tự dọn mỗi ngày." : "Đã tắt tự dọn.");
    refresh();
    return { ok: true as const };
  }

  const data = cleanup.data;
  const amount = data ? `${formatNumber(data.count)} trend (${formatBytes(data.bytes)})` : "";

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-h3 font-semibold text-ink">Dọn trend cũ</h2>
        <p className="mt-1 text-sm text-body">
          Trend quá {data?.keepDays ?? 30} ngày sẽ bị xóa cả video lẫn dữ liệu. Trend đã ghim hoặc có người lưu thì giữ.
        </p>
      </div>
      {cleanup.isPending ? (
        <Skeleton className="h-11 w-full rounded-md" />
      ) : !data ? (
        <p role="alert" className="text-sm text-danger-ink">
          {cleanup.error?.message ?? "Không đọc được số trend cũ."}
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              className="size-5 accent-brand-ink"
              checked={data.auto}
              disabled={saving}
              onChange={(event) => {
                // Turning it on deletes data every day from now on, so it asks first.
                if (event.target.checked) return setConfirming("auto");
                void setAuto(false).then((result) => (result.ok ? null : toast.error(result.message)));
              }}
            />
            Tự dọn mỗi ngày
          </label>
          <Button type="button" variant="secondary" disabled={data.count === 0} onClick={() => setConfirming("purge")}>
            <Trash2 aria-hidden />
            {data.count === 0 ? "Chưa có trend cũ" : `Dọn ${formatNumber(data.count)} trend`}
          </Button>
        </div>
      )}

      <ConfirmSheet
        open={confirming !== null}
        onOpenChange={(open) => (open ? null : setConfirming(null))}
        title={confirming === "auto" ? "Bật tự dọn trend cũ?" : "Dọn trend cũ?"}
        description={
          confirming === "auto"
            ? `Mỗi ngày web tự xóa hẳn trend quá ${data?.keepDays ?? 30} ngày. ${data?.count ? `Hiện có ${amount} sẽ bị xóa ở lần chạy tới.` : "Hiện chưa có trend nào cần xóa."} Không lấy lại được.`
            : `Xóa hẳn ${amount}. Không lấy lại được.`
        }
        confirmLabel={confirming === "auto" ? "Bật tự dọn" : "Dọn ngay"}
        danger
        onConfirm={async () => {
          if (confirming === "auto") return setAuto(true);
          const result = await purgeOldTrendsAction({});
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success(`Đã dọn ${formatNumber(result.data.deleted)} trend.`);
          refresh();
          return { ok: true };
        }}
      />
    </Card>
  );
}
