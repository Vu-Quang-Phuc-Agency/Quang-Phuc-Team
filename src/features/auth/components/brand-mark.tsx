import Image from "next/image";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-10",
  md: "size-14",
  lg: "size-16",
} as const;

/** Official Agency Quang Phúc brand mark used across the site. */
export function BrandMark({ size = "md", className }: { size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0", SIZES[size], className)} aria-hidden>
      <Image
        src="/brand/mark-white.png"
        alt=""
        width={256}
        height={256}
        loading="eager"
        className="size-full object-contain"
      />
    </span>
  );
}
