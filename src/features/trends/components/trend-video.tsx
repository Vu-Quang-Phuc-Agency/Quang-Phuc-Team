"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Muted, looping CapCut preview that plays only while the card is on screen (docs/01-scope.md M4).
 * The source is loaded the first time the card scrolls into view, never earlier.
 * With reduced motion turned on, the cover image stays and nothing plays.
 */
export function TrendVideo({ trendId, className }: { trendId: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || failed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          setSrc((current) => current ?? `/api/trends/${trendId}/video`);
          // play() rejects when the browser blocks it; the cover image simply stays.
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [trendId, failed]);

  // Start playing as soon as the first source is attached while the card is visible.
  useEffect(() => {
    if (src) void ref.current?.play().catch(() => undefined);
  }, [src]);

  if (failed) return null;
  return (
    <video
      ref={ref}
      src={src ?? undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      tabIndex={-1}
      disablePictureInPicture
      onPlaying={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onError={() => setFailed(true)}
      className={cn(
        "absolute inset-0 size-full object-cover transition-opacity duration-300",
        playing ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  );
}
