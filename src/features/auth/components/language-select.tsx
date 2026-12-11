"use client";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useLanguage, type Lang } from "./language-provider";

const OPTIONS: { value: Lang; label: string; short: string }[] = [
  { value: "vi", label: "Tiếng Việt", short: "VI" },
  { value: "en", label: "English", short: "EN" },
];

export function LanguageSelect() {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((option) => option.value === lang) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={lang === "vi" ? "Chọn ngôn ngữ" : "Select language"}
        className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-caption font-semibold text-body transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none sm:px-3"
      >
        <Languages className="size-4 text-muted" strokeWidth={1.75} aria-hidden />
        {current.short}
        <ChevronDown
          className={cn("size-3.5 text-muted transition-transform duration-150", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={lang === "vi" ? "Chọn ngôn ngữ" : "Select language"}
          className="absolute top-full right-0 z-40 mt-2 w-40 rounded-sm border border-line bg-card p-1 shadow-float"
        >
          {OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === lang}
              onClick={() => {
                setLang(option.value);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-xs px-2.5 py-2 text-left text-sm text-body transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none"
            >
              {option.label}
              {option.value === lang ? (
                <Check className="size-4 text-brand-ink" strokeWidth={2.25} aria-hidden />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
