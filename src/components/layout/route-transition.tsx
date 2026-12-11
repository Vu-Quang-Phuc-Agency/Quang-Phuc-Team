"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Replays a short entrance animation whenever the route changes. */
export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
