"use client";
import {
  Clapperboard,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Search,
  Store,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { CopyChip } from "./copy-chip";
import { LANDING_CONTAINER } from "./landing-layout";
import { Reveal, SPRING_SNAPPY, SPRING_SOFT } from "./motion";
import { SectionHeader } from "./section-header";

const SEARCH_KEYWORD = "qphucs";
const VIDEO_SRC = "/landing/huong-dan-tim-dai-ly.mp4";
const VIDEO_POSTER = "/landing/huong-dan-tim-dai-ly.jpg";

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-sm font-bold text-ink">{children}</code>;
}

/** `start` is the second in the guide video where this step begins. */
const STEPS: { icon: LucideIcon; title: string; body: ReactNode; start: number; copy?: string }[] = [
  {
    icon: Clapperboard,
    title: "Mở tìm kiếm",
    body: <>Mở CapCut, vào tab Mẫu, bấm ô &quot;Tìm kiếm CapCut&quot;.</>,
    start: 0,
  },
  {
    icon: Search,
    title: "Gõ từ khóa",
    body: (
      <>
        Gõ: <Code>{SEARCH_KEYWORD}</Code>
      </>
    ),
    start: 1,
    copy: SEARCH_KEYWORD,
  },
  { icon: UsersRound, title: "Chọn tab Người dùng", body: <>Chọn tab &quot;Người dùng&quot;.</>, start: 3.6 },
  {
    icon: UserRound,
    title: "Chọn tài khoản Vầng",
    body: (
      <>
        Chọn tài khoản tên &quot;Vầng&quot; (ID: <Code>{SEARCH_KEYWORD}</Code>, avatar con mèo).
      </>
    ),
    start: 5.2,
  },
  {
    icon: Store,
    title: "Bấm mục Đại lý",
    body: <>Trên trang cá nhân, bấm mục &quot;Đại lý&quot; (nằm cạnh &quot;Bảng vàng thành tích&quot;).</>,
    start: 7.6,
  },
  {
    icon: Hand,
    title: "Kéo đến Đăng ký ngay",
    body: <>Trang &quot;CapCut&quot; hiện ra. Kéo xuống đến phần &quot;Đăng ký ngay&quot;.</>,
    start: 11,
  },
];

function stepAt(time: number) {
  let index = 0;
  STEPS.forEach((step, i) => {
    if (time >= step.start) index = i;
  });
  return index;
}

function PhoneVideo({
  videoRef,
  playing,
  progress,
  onToggle,
  onTime,
  onPlayState,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  playing: boolean;
  progress: number;
  onToggle: () => void;
  onTime: (time: number, duration: number) => void;
  onPlayState: (playing: boolean) => void;
}) {
  return (
    <motion.figure
      className="mx-auto w-full max-w-[300px]"
      initial={{ opacity: 0, y: 40, rotate: -3 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={SPRING_SOFT}
    >
      <div className="relative">
        <div aria-hidden className="landing-aura absolute -inset-10 -z-10 rounded-full opacity-70" />
        <div className="landing-ring rounded-[40px] shadow-overlay">
          <div className="landing-ring-inner relative p-2.5">
            <span
              aria-hidden
              className="absolute top-4 left-1/2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-night"
            />
            <video
              ref={videoRef}
              className="aspect-[540/1170] w-full rounded-[30px] bg-night object-cover"
              src={VIDEO_SRC}
              poster={VIDEO_POSTER}
              muted
              playsInline
              preload="metadata"
              onClick={onToggle}
              onTimeUpdate={(event) => onTime(event.currentTarget.currentTime, event.currentTarget.duration)}
              onPlay={() => onPlayState(true)}
              onPause={() => onPlayState(false)}
              onEnded={() => onPlayState(false)}
            >
              Trình duyệt của bạn không phát được video.
            </video>

            <AnimatePresence>
              {!playing ? (
                <motion.button
                  type="button"
                  onClick={onToggle}
                  aria-label="Phát video hướng dẫn"
                  className="absolute inset-2.5 flex items-center justify-center rounded-[30px] bg-night/35"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <motion.span
                    className="flex size-16 items-center justify-center rounded-full bg-brand text-night shadow-overlay"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_SNAPPY}
                  >
                    {progress >= 0.99 ? (
                      <RotateCcw className="size-7" aria-hidden />
                    ) : (
                      <Play className="ml-1 size-7" aria-hidden />
                    )}
                  </motion.span>
                </motion.button>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "Tạm dừng" : "Phát"}
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink transition-colors hover:border-brand/50"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
          <motion.div className="h-full origin-left rounded-full bg-brand" style={{ scaleX: progress }} />
        </div>
      </div>
      <figcaption className="mt-2 text-center text-caption text-muted">
        Bấm vào từng bước để tua video tới đúng đoạn đó
      </figcaption>
    </motion.figure>
  );
}

export function StepOne() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      if (video.ended) video.currentTime = 0;
      void video.play();
    } else video.pause();
  }

  function seekTo(index: number) {
    const video = videoRef.current;
    setActive(index);
    if (!video) return;
    video.currentTime = STEPS[index].start + 0.05;
    void video.play();
  }

  return (
    <section className="relative border-y border-line bg-card-soft/60">
      <div className={`${LANDING_CONTAINER} flex flex-col gap-12 py-16 sm:py-24`}>
        <SectionHeader
          id="buoc-1"
          index="01"
          eyebrow="Bước 1"
          title="Tìm đại lý trên CapCut"
          description="Làm theo 6 thao tác dưới đây. Video bên cạnh chạy đúng từng màn hình — bước đang phát sẽ sáng lên."
        />
        <div className="grid gap-12 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <PhoneVideo
              videoRef={videoRef}
              playing={playing}
              progress={progress}
              onToggle={toggle}
              onPlayState={setPlaying}
              onTime={(time, duration) => {
                setActive(stepAt(time));
                setProgress(duration ? time / duration : 0);
              }}
            />
          </div>

          <ol className="grid gap-4 sm:grid-cols-2">
            {STEPS.map((step, index) => {
              const isActive = index === active;
              return (
                <li key={step.title} className="h-full">
                  <Reveal delay={index * 0.06} className="h-full">
                    <motion.div
                      role="button"
                      tabIndex={0}
                      onClick={() => seekTo(index)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          seekTo(index);
                        }
                      }}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.985 }}
                      transition={SPRING_SNAPPY}
                      aria-current={isActive ? "step" : undefined}
                      className={cn(
                        "relative flex h-full cursor-pointer flex-col gap-3 overflow-hidden rounded-2xl border p-5 transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none",
                        isActive ? "border-brand/60 bg-card" : "border-line bg-card/70 hover:border-brand/30",
                      )}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId="step-one-active"
                          aria-hidden
                          className="absolute inset-x-0 top-0 h-0.5 bg-brand"
                          transition={SPRING_SNAPPY}
                        />
                      ) : null}
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={cn(
                            "flex size-10 items-center justify-center rounded-xl border transition-colors [&_svg]:size-5",
                            isActive
                              ? "border-brand bg-brand text-night"
                              : "border-brand/30 bg-brand-tint text-brand-ink",
                          )}
                        >
                          <step.icon strokeWidth={1.75} aria-hidden />
                        </span>
                        <span
                          className={cn(
                            "font-mono text-sm font-bold transition-colors",
                            isActive ? "text-brand-ink" : "text-muted",
                          )}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <p className="text-base font-bold text-ink">{step.title}</p>
                      <p className="text-sm leading-6 text-body">{step.body}</p>
                      {step.copy ? (
                        <div className="mt-auto pt-1" onClick={(event) => event.stopPropagation()}>
                          <CopyChip text={step.copy} label="Chép từ khóa" />
                        </div>
                      ) : null}
                    </motion.div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
