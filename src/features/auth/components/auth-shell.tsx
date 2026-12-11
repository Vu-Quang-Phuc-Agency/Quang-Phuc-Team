"use client";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AuthBrandPanel } from "./auth-brand-panel";
import { AuthShowcasePanel } from "./auth-showcase-panel";
import { BrandMark } from "./brand-mark";
import { FilmStrip } from "./film-strip";
import { LanguageSelect } from "./language-select";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-linear-to-br from-brand-tint/70 via-bg to-bg" />
        <div className="absolute -top-40 -left-32 size-[36rem] rounded-full bg-brand/15 blur-3xl" />
        <div className="absolute top-1/4 -right-40 size-[30rem] rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute -bottom-48 left-1/3 size-[28rem] rounded-full bg-brand-strong/10 blur-3xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_78%)] [background-size:24px_24px] opacity-40" />
        <svg className="absolute -bottom-24 left-[2%] w-[80%] text-brand/15" viewBox="0 0 600 300" fill="none">
          <path d="M0 300C150 240 230 90 600 20" stroke="currentColor" strokeWidth="1.5" />
          <path d="M0 300C200 260 320 150 600 120" stroke="currentColor" strokeWidth="1" />
        </svg>
        <FilmStrip className="absolute top-24 -left-8 hidden rotate-12 sm:flex" />
        <FilmStrip className="absolute -right-8 bottom-20 hidden -rotate-6 lg:flex" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh w-full flex-col px-4 pt-4 pb-5 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <p className="truncate text-[13px] leading-tight font-bold tracking-[-0.01em] text-ink sm:text-sm">
                Agency Quang Phúc
              </p>
              <p className="mt-0.5 text-[9px] font-semibold tracking-[0.18em] text-muted uppercase">
                Manage · Create · Grow
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-1.5 rounded-full border border-line bg-card p-1 shadow-soft">
            <LanguageSelect />
            <ThemeToggle className="size-9 border-0 bg-transparent shadow-none backdrop-blur-none" />
          </div>
        </header>

        <div className="grid flex-1 items-center gap-8 py-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(420px,460px)] lg:gap-10 xl:grid-cols-[32fr_36fr_32fr] xl:gap-10 2xl:gap-12">
          <AuthBrandPanel className="hidden max-w-[30rem] justify-self-center lg:block 2xl:max-w-[34rem]" />
          <div className="mx-auto w-full max-w-[540px] auth-fade-in">{children}</div>
          <AuthShowcasePanel className="hidden xl:block xl:justify-self-center" />
        </div>

        <footer className="text-center text-caption text-muted">Agency Quang Phúc · Powered by CapCut</footer>
      </div>
    </main>
  );
}
