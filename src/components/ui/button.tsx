import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import { Children, cloneElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 🔒 v4 variants: primary · secondary · ghost · danger. Sizes: sm 36 · md 44 · lg 52 · icon 44. */
export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-button font-semibold whitespace-nowrap transition-all duration-150 select-none focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-night shadow-soft hover:bg-brand-strong focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none",
        secondary:
          "border border-line bg-card text-ink shadow-soft hover:border-brand/30 hover:bg-card-soft active:bg-surface",
        ghost: "bg-transparent text-body hover:bg-surface/70 hover:text-ink active:bg-surface",
        danger:
          "bg-danger-solid text-white shadow-soft hover:bg-danger-solid/90 focus-visible:ring-4 focus-visible:ring-danger/30 focus-visible:outline-none",
      },
      size: {
        sm: "h-9 px-4",
        md: "h-11 px-5",
        lg: "h-13 px-6",
        icon: "size-11 rounded-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);

  // Slot needs exactly one child element, so asChild renders the child as-is.
  if (asChild) {
    const child = Children.only(children);
    const busy = disabled || loading;
    const withSpinner = (node: ReactNode) =>
      loading ? (
        <>
          <Loader2 className="animate-spin" aria-hidden />
          {node}
        </>
      ) : (
        node
      );

    return (
      <Slot.Root
        className={cn(classes, busy && "pointer-events-none opacity-50")}
        aria-busy={loading || undefined}
        aria-disabled={busy || undefined}
        {...props}
      >
        {isValidElement(child)
          ? cloneElement(
              child as ReactElement<{ children?: ReactNode }>,
              undefined,
              withSpinner((child.props as { children?: ReactNode }).children),
            )
          : children}
      </Slot.Root>
    );
  }

  return (
    <button className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
