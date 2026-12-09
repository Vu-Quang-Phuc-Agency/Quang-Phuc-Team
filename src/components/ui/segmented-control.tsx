"use client";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = { value: T; label: string };

/** 🔒 v2 segmented control: surface track, floating thumb, full radius. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex gap-1 rounded-full border border-glass-line bg-surface/80 p-1 shadow-soft backdrop-blur-xl",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-9 flex-1 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-all duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.98]",
              active ? "bg-card-hover text-ink shadow-soft" : "text-muted hover:text-body active:bg-card-soft",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
