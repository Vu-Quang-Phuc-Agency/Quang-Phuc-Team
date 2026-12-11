import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Auth surface: white card, 16px radius and soft overlay shadow. */
export function AuthCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-line bg-card p-6 shadow-overlay sm:p-8 2xl:p-10",
        className,
      )}
    >
      {children}
    </div>
  );
}
