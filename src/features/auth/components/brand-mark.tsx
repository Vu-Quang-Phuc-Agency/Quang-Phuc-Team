import Image from "next/image";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-10",
  md: "size-14",
  lg: "size-16",
} as const;

/** Official Agency Quang Phúc brand mark (square), used in app bars and sidebars. */
export function BrandMark({ size = "md", className }: { size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0", SIZES[size], className)} aria-hidden>
      <Image
        src="/brand/mark-white-v2.png"
        alt=""
        width={256}
        height={256}
        loading="eager"
        className="size-full object-contain"
      />
    </span>
  );
}

/** Full brand lockup: mark + AGENCY + QUANG PHÚC. Use where there is room for the whole logo. */
export function BrandLockup({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/lockup-white-v2.png"
      alt="Agency Quang Phúc"
      width={1963}
      height={1066}
      loading="eager"
      className={cn("h-auto w-auto max-w-full object-contain", className)}
    />
  );
}
