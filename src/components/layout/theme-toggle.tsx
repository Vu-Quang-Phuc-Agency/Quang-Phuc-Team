"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "qp-theme";
type Theme = "light" | "dark" | "system";

function systemIsDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function resolved(theme: Theme) {
  return theme === "system" ? (systemIsDark() ? "dark" : "light") : theme;
}

function storedTheme(): Theme | null {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system" ? stored : null;
}

function apply(theme: Theme) {
  const dark = resolved(theme) === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--color-bg").trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
}

let listenerAttached = false;

function ensureSystemListener() {
  if (listenerAttached) return;
  listenerAttached = true;
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    const stored = storedTheme();
    if (!stored || stored === "system") apply("system");
  });
}

/** Light/dark switch. Defaults to the system theme until the user picks one. */
export function ThemeToggle({ className }: { className?: string }) {
  useEffect(() => {
    apply(storedTheme() ?? "system");
    ensureSystemListener();
  }, []);

  function toggle() {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    window.localStorage.setItem(STORAGE_KEY, next);
    apply(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Đổi giao diện sáng/tối"
      title="Đổi giao diện sáng/tối"
      className={cn(
        "relative flex size-11 items-center justify-center rounded-full border border-glass-line bg-card-soft text-ink backdrop-blur-xl transition-transform focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-95",
        className,
      )}
    >
      <Moon className="size-5 dark:hidden" strokeWidth={1.75} aria-hidden />
      <Sun className="hidden size-5 dark:block" strokeWidth={1.75} aria-hidden />
    </button>
  );
}
