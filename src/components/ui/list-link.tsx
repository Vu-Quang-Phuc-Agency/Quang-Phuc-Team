"use client";
import { LoaderCircle } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Link for long lists: nothing is fetched while scrolling. The page starts loading as soon as the
 * finger or mouse touches the item, a moment before the tap ends.
 */
export function ListLink({ onPointerEnter, onPointerDown, ...props }: ComponentProps<typeof Link>) {
  const [touched, setTouched] = useState(false);
  return (
    <Link
      {...props}
      prefetch={touched ? null : false}
      onPointerEnter={(event) => {
        setTouched(true);
        onPointerEnter?.(event);
      }}
      onPointerDown={(event) => {
        setTouched(true);
        onPointerDown?.(event);
      }}
    />
  );
}

/** Covers a picture tile with a spinner while its page opens, so a tap always answers at once. */
export function PendingOverlay() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className="absolute inset-0 z-10 flex items-center justify-center bg-night/45">
      <LoaderCircle className="size-7 animate-spin text-white" aria-hidden />
    </span>
  );
}
