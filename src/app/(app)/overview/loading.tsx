import { LoadingBar } from "@/components/ui/loading-bar";
import { Skeleton } from "@/components/ui/skeleton";

export default function OverviewLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-6">
      <LoadingBar />
      <span className="sr-only">Đang tải…</span>
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-4 gap-x-1 gap-y-4 sm:gap-3">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <Skeleton className="size-14 rounded-lg" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
      <div className="flex gap-2.5 overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[9/16] w-32 shrink-0 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
