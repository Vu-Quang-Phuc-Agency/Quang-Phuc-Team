"use client";

import { Loader2 } from "lucide-react";
import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** Replaces trailing link content with a spinner while that link's navigation is pending. */
export function PendingTrailing({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  if (pending) return <Loader2 className="size-5 shrink-0 animate-spin text-brand-strong" aria-hidden />;
  return <>{children}</>;
}
