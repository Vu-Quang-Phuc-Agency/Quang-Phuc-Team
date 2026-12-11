import { cn } from "@/lib/utils";

/** Decorative film-strip holes. Purely visual. */
export function FilmStrip({ className, count = 6 }: { className?: string; count?: number }) {
  return (
    <div aria-hidden className={cn("flex gap-1.5 rounded-xs bg-night/85 p-1.5 shadow-soft", className)}>
      {Array.from({ length: count }).map((_, index) => (
        <span key={index} className="size-1.5 shrink-0 rounded-[1px] bg-white/60" />
      ))}
    </div>
  );
}
