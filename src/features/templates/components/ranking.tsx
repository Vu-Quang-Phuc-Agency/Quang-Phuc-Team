"use client";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { cn } from "@/lib/utils";
import { getRankingAction } from "../actions";
import { TEAM_TAG } from "@/lib/capcut-links";

export function Ranking({ myId }: { myId: string }) {
  const query = useQuery({
    queryKey: ["templates", "ranking"],
    queryFn: async () => unwrap(await getRankingAction({})),
  });

  if (query.isPending) return <Skeleton className="h-64 w-full rounded-lg" />;
  if (query.isError) return <QueryError message={query.error.message} onRetry={() => void query.refetch()} />;

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-line px-4 py-3.5">
        <h2 className="text-h3 font-semibold text-ink">Bảng xếp hạng</h2>
        <p className="mt-0.5 text-caption text-muted">
          Theo tổng lượt xuất của các mẫu {TEAM_TAG} đã gửi và đã xác nhận kênh.
        </p>
      </div>
      {query.data.length === 0 ? (
        <EmptyState icon={Trophy} text="Chưa có ai trên bảng xếp hạng. Hãy gửi mẫu đầu tiên nhé." />
      ) : (
        <ol className="divide-y divide-line">
          {query.data.map((row, index) => (
            <li
              key={row.userId}
              className={cn("flex items-center gap-3 px-4 py-3", row.userId === myId && "bg-brand-tint")}
            >
              <span
                className={cn(
                  "w-7 shrink-0 text-center text-sm font-bold tabular-nums",
                  index < 3 ? "text-brand-ink" : "text-muted",
                )}
              >
                {index + 1}
              </span>
              <Avatar name={row.name} src={row.image} size={40} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-ink">{row.name}</span>
                  {row.userId === myId ? <Badge variant="brand">Bạn</Badge> : null}
                </span>
                <span className="block text-caption text-muted">{formatNumber(row.templates)} mẫu</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-bold text-ink tabular-nums">{formatNumber(row.usage)}</span>
                <span className="block text-caption text-muted">lượt xuất</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
