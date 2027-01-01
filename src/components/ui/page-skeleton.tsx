import { LoadingBar } from "./loading-bar";
import { Skeleton } from "./skeleton";

const MEDIA_GRID = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6";

/** 🔒 Waiting screen shaped like the page that is opening (docs/02-design-system.md §6). */
export function PageSkeleton({ variant }: { variant: "media" | "cards" | "list" | "form" }) {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-5">
      <LoadingBar />
      <span className="sr-only">Đang tải…</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <Skeleton className="h-11 w-full rounded-full" />
      {variant === "media" ? (
        <div className={MEDIA_GRID}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-[9/16] w-full rounded-lg" />
          ))}
        </div>
      ) : variant === "cards" ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="aspect-video w-full rounded-lg" />
          <Skeleton className="aspect-video w-full rounded-lg" />
        </div>
      ) : variant === "list" ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-44 w-full rounded-lg" />
          <Skeleton className="h-28 w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}
