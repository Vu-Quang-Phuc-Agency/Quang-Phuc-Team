"use client";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ProgressRing } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { LevelStatus } from "@/lib/levels";
import { unwrap } from "@/lib/result";
import { getMyLevels } from "../actions";

type LevelData = { levels: LevelStatus[]; currentLevelId: string | null };

/** Home card: the level the member is working on right now and how far along it is. */
export function HomeProgress({ initialData }: { initialData: LevelData }) {
  const query = useQuery({
    queryKey: ["levels-progress"],
    queryFn: async () => unwrap(await getMyLevels({})),
    initialData,
    staleTime: 30_000,
  });

  if (query.isPending) return <Skeleton className="h-20 w-full rounded-lg" />;
  if (query.isError) return <p className="text-sm text-danger-ink">{query.error.message}</p>;

  const { levels, currentLevelId } = query.data;
  const current = levels.find((l) => l.id === currentLevelId);
  if (!current) {
    return <p className="text-caption font-semibold text-ink">Lộ trình học chưa có level nào.</p>;
  }
  const pct = current.requiredTotal > 0 ? (current.requiredDone / current.requiredTotal) * 100 : 100;
  const allDone = levels.length > 0 && levels.every((l) => l.complete);

  return (
    <Link
      href="/hoc"
      className="flex items-center gap-3 rounded-lg border border-glass-line bg-card-soft p-3 shadow-soft backdrop-blur-xl transition-transform duration-150 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.99]"
    >
      <ProgressRing value={pct} size={52} strokeWidth={6} label={`Tiến độ level ${current.number}`}>
        <span className="text-caption font-bold text-ink">{Math.round(pct)}%</span>
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">
          {allDone ? "Bạn đã hoàn thành lộ trình" : `Level ${current.number}: ${current.name}`}
        </p>
        <p className="text-caption text-muted">
          {current.requiredTotal > 0 && !allDone
            ? `${current.requiredDone}/${current.requiredTotal} bài bắt buộc`
            : "Mở thư viện bài học"}
        </p>
      </div>
      <ChevronRight className="size-5 text-muted" aria-hidden />
    </Link>
  );
}
