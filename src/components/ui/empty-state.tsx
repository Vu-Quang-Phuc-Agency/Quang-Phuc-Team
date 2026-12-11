import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** 🔒 v2 empty state: 40px icon inside a soft tile + one sentence + optional action. */
export function EmptyState({ icon: Icon, text, action }: { icon: LucideIcon; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-lg bg-surface text-muted">
        <Icon className="size-7" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="max-w-xs text-sm text-body">{text}</p>
      {action}
    </div>
  );
}
