import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  brand: "bg-brand text-night",
  deep: "bg-brand-strong text-white",
  soft: "bg-brand-tint-strong text-ink",
  ink: "bg-night text-white",
} as const;

const SIZES = {
  sm: "size-9 rounded-xs [&_svg]:size-4",
  md: "size-11 rounded-md [&_svg]:size-5",
  lg: "size-14 rounded-lg [&_svg]:size-7",
} as const;

/** 🔒 v5 icon tile: blue family only. Decorative only — always pair with a label. */
export function IconTile({
  icon: Icon,
  tone = "brand",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center shadow-soft",
        TONES[tone],
        SIZES[size],
        className,
      )}
      aria-hidden
    >
      <Icon strokeWidth={1.75} />
    </span>
  );
}
