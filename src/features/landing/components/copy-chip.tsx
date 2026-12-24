"use client";
import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { SPRING_SNAPPY } from "./motion";

/** Landing copy button: icon morphs to a check and the label swaps with a short slide. */
export function CopyChip({
  text,
  label = "Chép",
  size = "sm",
  className,
}: {
  text: string;
  label?: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      transition={SPRING_SNAPPY}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          toast.error("Không sao chép được. Hãy chọn và sao chép thủ công.");
        }
      }}
      aria-label={copied ? "Đã sao chép" : `${label}: ${text}`}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-full border font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none",
        size === "lg" ? "h-12 px-5 text-button" : "h-9 px-3.5 text-sm",
        copied
          ? "border-success/40 bg-success-tint text-success-ink"
          : "border-line bg-surface text-ink hover:border-brand/40 hover:bg-card-hover",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? "done" : "idle"}
          initial={{ opacity: 0, y: 10, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.8 }}
          transition={SPRING_SNAPPY}
          className="inline-flex items-center gap-2"
        >
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? "Đã chép" : label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
