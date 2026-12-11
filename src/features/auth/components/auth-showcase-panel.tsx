"use client";
import { Clapperboard, Music2, Play, Scissors, Sparkles, Wand2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FilmStrip } from "./film-strip";
import { useLanguage } from "./language-provider";

const COPY = {
  vi: "Dựng video, quản lý đội nhóm và lan toả nội dung sáng tạo.",
  en: "Edit videos, manage your team and share creative content.",
};

const WAVEFORM = [42, 68, 34, 82, 55, 38, 72, 46, 88, 52, 64, 30, 76, 58, 44, 70, 36, 80, 50, 40, 66, 48, 74, 34];

function FloatingTile({
  children,
  className,
  slow = false,
}: {
  children: ReactNode;
  className?: string;
  slow?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute flex items-center justify-center rounded-md border border-line bg-card text-ink shadow-float backdrop-blur-xl",
        slow ? "auth-float-slow" : "auth-float",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function AuthShowcasePanel({ className }: { className?: string }) {
  const { lang } = useLanguage();

  return (
    <aside className={cn("relative w-full max-w-[420px] 2xl:max-w-[500px]", className)} aria-hidden>
      <div className="relative auth-fade-in" style={{ animationDelay: "120ms" }}>
        <div className="absolute -inset-8 -z-10 rounded-full bg-brand/10 blur-3xl" />

        <div className="relative rotate-[-1.5deg] rounded-lg border border-line bg-night p-3 shadow-overlay">
          <div className="flex items-center gap-1.5 px-1 pb-3">
            <span className="size-2 rounded-full bg-danger/70" />
            <span className="size-2 rounded-full bg-warning/70" />
            <span className="size-2 rounded-full bg-success/70" />
            <span className="ml-auto font-mono text-[10px] font-medium text-white/45">quangphuc_final.mp4</span>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-md bg-linear-to-br from-brand-strong/90 via-brand/70 to-brand-tint-strong">
            <div className="absolute inset-0 [background-image:linear-gradient(var(--color-white)_1px,transparent_1px),linear-gradient(90deg,var(--color-white)_1px,transparent_1px)] [background-size:28px_28px] opacity-20" />
            <span className="absolute top-2.5 left-2.5 rounded-full bg-night/60 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-white/90 backdrop-blur-sm">
              CapCut · 4K
            </span>
            <span className="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full bg-night/50 text-white backdrop-blur-sm">
              <Play className="size-3.5 fill-current" />
            </span>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-12 items-center justify-center rounded-full border border-white/40 bg-white/20 text-white shadow-float backdrop-blur-sm">
                <Play className="size-5 fill-current" />
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-linear-to-t from-night/85 to-transparent px-3 pt-10 pb-2.5">
              <div>
                <p className="text-[11px] leading-tight font-semibold text-white">Summer Campaign · Cut 03</p>
                <p className="mt-0.5 text-[9px] text-white/65">Video 4K · 24 fps</p>
              </div>
              <span className="font-mono text-[9px] text-white/75">00:24</span>
            </div>
          </div>

          <div className="relative mt-3 rounded-md border border-white/10 bg-white/5 p-2.5">
            <div className="mb-1.5 flex justify-between font-mono text-[8px] text-white/35">
              <span>00:00</span>
              <span>00:12</span>
              <span>00:24</span>
            </div>
            <div className="relative space-y-1.5">
              <div className="flex gap-1">
                <span className="h-5 w-[42%] rounded-[4px] bg-linear-to-r from-brand/90 to-brand-strong/80" />
                <span className="h-5 w-[24%] rounded-[4px] bg-brand-strong/80" />
                <span className="h-5 w-[28%] rounded-[4px] bg-brand/60" />
              </div>
              <div className="flex h-5 items-center gap-[3px] overflow-hidden rounded-[4px] bg-white/5 px-1">
                {WAVEFORM.map((height, index) => (
                  <span
                    key={index}
                    className="w-[3px] shrink-0 rounded-full bg-brand/50"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
              <span className="absolute top-0 bottom-0 left-[52%] w-px bg-white/80">
                <span className="absolute -top-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white" />
              </span>
            </div>
          </div>

          <FilmStrip className="absolute -top-5 -right-5 rotate-12" />
          <FilmStrip className="absolute -bottom-5 -left-6 -rotate-6" count={5} />
        </div>

        <FloatingTile className="-top-4 right-14 size-10 text-brand-ink">
          <Clapperboard className="size-5" strokeWidth={1.75} />
        </FloatingTile>
        <FloatingTile className="top-28 -left-5 size-11 text-brand-strong" slow>
          <Scissors className="size-5" strokeWidth={1.75} />
        </FloatingTile>
        <FloatingTile className="top-1/2 -right-4 size-11 text-brand">
          <Music2 className="size-5" strokeWidth={1.75} />
        </FloatingTile>
        <FloatingTile className="bottom-24 -left-4 size-10 text-brand-ink" slow>
          <Wand2 className="size-5" strokeWidth={1.75} />
        </FloatingTile>
        <FloatingTile className="right-[-14px] bottom-8 size-10 text-ink">
          <Sparkles className="size-5" strokeWidth={1.75} />
        </FloatingTile>
      </div>

      <div className="mt-6 text-center 2xl:mt-8">
        <p className="text-h2 font-bold tracking-[-0.01em] text-ink 2xl:text-[26px]">Create More Together</p>
        <p className="mx-auto mt-1.5 max-w-[290px] text-sm text-body 2xl:max-w-[320px] 2xl:text-[15px]">{COPY[lang]}</p>
      </div>
    </aside>
  );
}
