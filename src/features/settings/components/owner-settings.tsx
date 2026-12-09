"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { unwrap } from "@/lib/result";
import { cn } from "@/lib/utils";
import { getOwnerSettingsAction, setTrendAutoPublishAction } from "../actions";

export function OwnerSettings() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const query = useQuery({
    queryKey: ["owner-settings"],
    queryFn: async () => unwrap(await getOwnerSettingsAction({})),
  });

  if (query.isPending) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (query.isError) {
    return (
      <p role="alert" className="text-sm text-danger-ink">
        {query.error.message}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 font-bold">Cài đặt</h1>
          <p className="mt-1 text-sm text-body">Chỉ chủ team thấy mục này.</p>
        </div>
        <Badge variant="brand">
          <ShieldCheck aria-hidden /> Owner
        </Badge>
      </div>
      <Card className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Tự đăng trend từ nguồn tự động</p>
          <p className="mt-1 text-caption text-body">
            Khi tắt, trend mới quét được sẽ nằm ở mục Chờ duyệt. Trend thêm tay vẫn do admin quyết định.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={query.data.trendAutoPublish}
          aria-label="Tự đăng trend từ nguồn tự động"
          disabled={pending}
          onClick={async () => {
            const next = !query.data.trendAutoPublish;
            setPending(true);
            const result = await setTrendAutoPublishAction({ value: next });
            setPending(false);
            if (result.ok) {
              toast.success(next ? "Trend tự quét sẽ tự đăng." : "Trend tự quét sẽ chờ duyệt.");
              await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
            } else toast.error(result.error.message);
          }}
          className={cn(
            "relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-200 before:absolute before:-inset-2.5 before:content-[''] focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none disabled:opacity-60",
            query.data.trendAutoPublish ? "bg-brand shadow-glow" : "bg-line",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-soft transition-transform duration-200",
              query.data.trendAutoPublish && "translate-x-5",
            )}
            aria-hidden
          />
        </button>
      </Card>
      <Card className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-violet-tint text-ink">
          <RefreshCw className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Quét trend thủ công</h2>
          <p className="text-caption text-body">Admin bấm “Quét ngay” trong trang Trend; không chạy worker nền.</p>
        </div>
      </Card>
    </div>
  );
}
