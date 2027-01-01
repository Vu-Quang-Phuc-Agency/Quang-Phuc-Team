"use client";
import { cn } from "@/lib/utils";

/** Fills its positioned parent. A missing picture leaves the plain card, never the browser's broken-picture icon. */
export function CoverImage({ src, alt = "", className }: { src: string; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by our own routes
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn("absolute inset-0 size-full object-cover", className)}
      // Pictures that failed before React was ready never fire onError, so check once on mount too.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0) node.classList.add("invisible");
      }}
      onError={(event) => event.currentTarget.classList.add("invisible")}
    />
  );
}
