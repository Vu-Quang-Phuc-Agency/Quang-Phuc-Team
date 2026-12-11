"use client";
import { Toaster as Sonner } from "sonner";

/** 🔒 v2 Toast: glass, top-center, auto-hide 4s. Variants used: success · error · info. */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      duration={4000}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-2xl !border !border-line !bg-card !text-ink !shadow-float !font-sans !text-sm !gap-3 !backdrop-blur-xl",
          description: "!text-body",
          success: "[&_[data-icon]]:!text-success",
          error: "[&_[data-icon]]:!text-danger",
          info: "[&_[data-icon]]:!text-brand-ink",
        },
      }}
    />
  );
}

export { toast } from "sonner";
