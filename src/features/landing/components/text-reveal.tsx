import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

type TextTag = "div" | "h2" | "h3" | "li" | "p" | "span";

export function TextReveal({
  as: Tag = "p",
  variant = "copy",
  delay = 0,
  className,
  children,
}: {
  as?: TextTag;
  variant?: "copy" | "heading" | "soft";
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn("text-reveal", `text-reveal-${variant}`, className)}
      style={{ "--text-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
