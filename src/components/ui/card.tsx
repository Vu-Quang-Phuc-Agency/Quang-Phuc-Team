import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** 🔒 Card v3: white surface, hairline line border, radius 16, very soft shadow. Use `glass` for floating layers. */
export function Card({
  className,
  interactive = false,
  glass = false,
  ...props
}: ComponentProps<"div"> & { interactive?: boolean; glass?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-lg border p-4 shadow-card transition-all duration-200",
        glass ? "border-line glass" : "border-line bg-card",
        interactive &&
          "cursor-pointer hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float active:translate-y-0 active:scale-[0.99]",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentProps<"h3">) {
  return <h3 className={cn("text-h3 font-semibold", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-sm text-body", className)} {...props} />;
}
