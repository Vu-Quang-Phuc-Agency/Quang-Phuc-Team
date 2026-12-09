import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** 🔒 v2 quick filter chip: dark ink when active, glass when idle. */
export function Chip({ active = false, className, ...props }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-all duration-150 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.97]",
        active
          ? "border-transparent bg-ink text-bg shadow-soft"
          : "border-glass-line bg-card-soft text-body backdrop-blur-xl hover:bg-card-hover",
        className,
      )}
      {...props}
    />
  );
}
