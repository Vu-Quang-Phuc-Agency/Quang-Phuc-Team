"use client";
import { LoaderCircle, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";

type State = "idle" | "loading" | "playing" | "paused";

// Only one trend video plays at a time: starting one pauses the previous one.
let current: HTMLVideoElement | null = null;

/**
 * Tap-to-play trend video with sound (docs/01-scope.md M4). Nothing loads or plays until the member
 * taps the card; tapping again pauses, and scrolling the card off screen pauses it too.
 */
export function TrendVideo({ trendId, title }: { trendId: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>("idle");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry && !entry.isIntersecting) video.pause();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    return () => {
      observer.disconnect();
      if (current === video) current = null;
    };
  }, []);

  function toggle() {
    const video = ref.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    // Attach the source inside the tap itself, so mobile browsers allow playback with sound.
    if (!video.currentSrc) {
      // `?f=1`: the saved-file URL; older cached redirects to HEVC source links used the bare path.
      video.src = `/api/trends/${trendId}/video?f=1`;
      setState("loading");
    }
    video.muted = false;
    video.play().catch((cause: unknown) => {
      // AbortError only means a pause() came first; anything else is a real failure.
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setState(video.currentSrc ? "paused" : "idle");
    });
  }

  return (
    <>
      <video
        ref={ref}
        loop
        playsInline
        preload="none"
        disablePictureInPicture
        aria-hidden
        tabIndex={-1}
        onPlay={(event) => {
          if (current && current !== event.currentTarget) current.pause();
          current = event.currentTarget;
        }}
        onWaiting={() => setState("loading")}
        onPlaying={() => {
          setShown(true);
          setState("playing");
        }}
        onPause={() => setState("paused")}
        onError={(event) => {
          const video = event.currentTarget;
          video.removeAttribute("src");
          video.load();
          setShown(false);
          setState("idle");
          toast.error("Không phát được video này. Thử lại sau nhé.");
        }}
        className={cn(
          "absolute inset-0 size-full object-cover transition-opacity duration-300",
          shown ? "opacity-100" : "opacity-0",
        )}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={state === "playing" ? `Dừng video ${title}` : `Phát video ${title}`}
        className="absolute inset-0 z-10 flex items-center justify-center focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
      >
        <span
          className={cn(
            "flex size-14 items-center justify-center rounded-full bg-night/45 text-white ring-1 ring-white/40 backdrop-blur-md transition-opacity duration-200",
            state === "playing" ? "opacity-0" : "opacity-100",
          )}
        >
          {state === "loading" ? (
            <LoaderCircle className="size-6 animate-spin" aria-hidden />
          ) : state === "playing" ? (
            <Pause className="size-6" aria-hidden />
          ) : (
            <Play className="ml-0.5 size-6" aria-hidden />
          )}
        </span>
      </button>
    </>
  );
}
