"use client";
import { LoaderCircle, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { createPlayerDeck, RETRY_DELAYS_MS, STALL_MS, trendVideoSource, type DeckPlayer } from "../player-deck";

type State = "idle" | "loading" | "playing";

type Controls = DeckPlayer & {
  /** The member wants this video to play, even while it is still loading or retrying. */
  isWanted: () => boolean;
  start: () => void;
  /** Data arrived: the connection is alive. */
  onProgress: () => void;
  onWaiting: () => void;
  onPlaying: () => void;
  onPause: () => void;
  onError: () => void;
  onMetadata: () => void;
};

// Shared by every card on the page: one video plays at a time and only a few stay loaded.
const deck = createPlayerDeck();

function createControls(video: HTMLVideoElement, trendId: string, setState: (state: State) => void): Controls {
  let wanted = false;
  let retries = 0;
  let resumeAt = 0;
  // After a failure the next load must not reuse a broken copy from the browser's cache.
  let failedBefore = false;
  let stallTimer: number | undefined;
  let retryTimer: number | undefined;

  const clearTimers = () => {
    window.clearTimeout(stallTimer);
    window.clearTimeout(retryTimer);
    stallTimer = undefined;
    retryTimer = undefined;
  };
  const watch = () => {
    window.clearTimeout(stallTimer);
    stallTimer = window.setTimeout(recover, STALL_MS);
  };
  const unload = () => {
    clearTimers();
    wanted = false;
    resumeAt = 0;
    video.pause();
    video.removeAttribute("src");
    video.load();
    setState("idle");
  };
  const play = () => {
    watch();
    video.muted = false;
    video.play().catch((cause: unknown) => {
      // The browser wants a fresh tap first. Other failures arrive as an `error` event or follow our own stop.
      if (cause instanceof DOMException && cause.name === "NotAllowedError") controls.stop();
    });
  };
  const open = () => {
    video.src = trendVideoSource(trendId, failedBefore ? Date.now() : undefined);
    play();
  };
  function recover() {
    clearTimers();
    failedBefore = true;
    resumeAt = video.currentTime || resumeAt;
    if (!wanted) return;
    const delay = RETRY_DELAYS_MS[retries];
    if (delay === undefined) {
      unload();
      toast.error(
        navigator.onLine ? "Không phát được video này. Bấm để thử lại nhé." : "Mất mạng. Có mạng lại thì bấm phát nhé.",
      );
      return;
    }
    retries += 1;
    setState("loading");
    retryTimer = window.setTimeout(() => {
      retryTimer = undefined;
      open();
    }, delay);
  }

  const controls: Controls = {
    isWanted: () => wanted,
    start() {
      wanted = true;
      retries = 0;
      setState("loading");
      deck.take(controls);
      // Attach the source inside the tap itself, so mobile browsers allow playback with sound.
      if (video.getAttribute("src") && !video.error) play();
      else open();
    },
    stop() {
      wanted = false;
      clearTimers();
      video.pause();
      setState("idle");
    },
    unload,
    onProgress() {
      if (stallTimer !== undefined) watch();
    },
    onWaiting() {
      if (!wanted) return;
      setState("loading");
      watch();
    },
    onPlaying() {
      clearTimers();
      if (wanted) setState("playing");
    },
    onPause() {
      // Paused by the phone itself (a call, the lock screen). Our own stops and reloads are handled already.
      if (wanted && video.paused && !video.error && retryTimer === undefined) controls.stop();
    },
    onError() {
      if (video.getAttribute("src")) recover();
    },
    onMetadata() {
      if (resumeAt > 0 && resumeAt < video.duration) video.currentTime = resumeAt;
      resumeAt = 0;
    },
  };
  return controls;
}

/**
 * Tap-to-play trend video with sound (docs/01-scope.md M4). Nothing loads or plays until the member
 * taps the card; tapping again pauses, and scrolling the card off screen pauses it too. A dropped
 * connection is retried from the same second before the member is told.
 */
export function TrendVideo({ trendId, title }: { trendId: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [state, setState] = useState<State>("idle");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const controls = createControls(video, trendId, setState);
    controlsRef.current = controls;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry && !entry.isIntersecting && controls.isWanted()) controls.stop();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    return () => {
      observer.disconnect();
      deck.drop(controls);
      controls.unload();
      controlsRef.current = null;
    };
  }, [trendId]);

  function toggle() {
    const controls = controlsRef.current;
    if (!controls) return;
    if (!controls.isWanted()) controls.start();
    // Still opening: an impatient second tap must not cancel it.
    else if (shown) controls.stop();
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
        onLoadedMetadata={() => controlsRef.current?.onMetadata()}
        onProgress={() => controlsRef.current?.onProgress()}
        onWaiting={() => controlsRef.current?.onWaiting()}
        onPlaying={() => {
          setShown(true);
          controlsRef.current?.onPlaying();
        }}
        onPause={() => controlsRef.current?.onPause()}
        onError={() => controlsRef.current?.onError()}
        // The source was replaced or removed: show the cover again instead of an empty box.
        onEmptied={() => setShown(false)}
        className={cn(
          "absolute inset-0 size-full object-cover transition-opacity duration-300",
          shown ? "opacity-100" : "opacity-0",
        )}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={state === "playing" ? `Dừng video ${title}` : `Phát video ${title}`}
        aria-busy={state === "loading" || undefined}
        className="absolute inset-0 z-10 flex items-center justify-center focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
      >
        <span
          className={cn(
            "flex size-14 items-center justify-center rounded-full bg-night/60 text-white ring-1 ring-white/40 transition-opacity duration-200",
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
