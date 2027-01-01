import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 🔒 v4 quick filter chip: brand when active, white card when idle. */
export function Chip({ active = false, className, ...props }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-all duration-150 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.97]",
        active
          ? "border-transparent bg-brand text-night shadow-soft"
          : "border-line bg-card text-body hover:border-brand/30 hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** One line of chips that scrolls sideways on phones and wraps on wider screens. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0"
    >
      {children}
    </div>
  );
}
