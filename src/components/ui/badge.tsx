import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** 🔒 v4 variants: neutral · brand · solid · success · warning · danger. Tint + ring. */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold whitespace-nowrap ring-1 ring-inset [&_svg]:size-4",
  {
    variants: {
      variant: {
        neutral: "bg-surface/80 text-body ring-line",
        brand: "bg-brand-tint text-brand-ink ring-brand/20",
        solid: "bg-brand-strong text-white ring-brand-strong/40",
        success: "bg-success-tint text-success-ink ring-success/20",
        warning: "bg-warning-tint text-warning-ink ring-warning/25",
        danger: "bg-danger-tint text-danger-ink ring-danger/20",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export function Badge({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
