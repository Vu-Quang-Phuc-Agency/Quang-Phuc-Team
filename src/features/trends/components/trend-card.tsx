"use client";
import {
  Bookmark,
  BookmarkCheck,
  Download,
  ExternalLink,
  Flame,
  LoaderCircle,
  Music,
  Pin,
  TrendingUp,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CoverImage } from "@/components/ui/cover-image";
import { parseCapcutLink } from "@/lib/capcut-links";
import { formatCompact, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HOT_THRESHOLD } from "../heat";
import type { listFeed } from "../service";
import { TrendVideo } from "./trend-video";

export type FeedTrend = Awaited<ReturnType<typeof listFeed>>[number];

type Props = {
  trend: FeedTrend;
  /** True while this card's video is being saved to the device. */
  saving: boolean;
  /** Another download is running: one at a time. */
  busy: boolean;
  onDownload: (href: string) => void;
  onToggleSaved: (trend: FeedTrend) => void;
};

export const trendVideoHref = (id: string) => `/api/trends/${id}/video?download=1`;

/** One 9:16 trend card: cover, tap-to-play video, save and download. */
export const TrendCard = memo(function TrendCard({ trend: t, saving, busy, onDownload, onToggleSaved }: Props) {
  const shownAt = formatRelative(t.publishedAt ?? t.firstSeenAt);
  const meta = t.hasVideo
    ? t.useCount !== null
      ? `${formatCompact(t.useCount)} lượt dùng`
      : shownAt
    : `${t.author ? `@${t.author} · ` : ""}${shownAt}`;

  const sourceName = parseCapcutLink(t.url) ? "CapCut" : "TikTok";

  return (
    <article className="group relative aspect-[9/16] overflow-hidden rounded-lg border border-line bg-surface">
      {t.coverUrl ? (
        <CoverImage src={t.coverUrl} />
      ) : (
        <div className="flex size-full items-center justify-center text-muted">
          {t.type === "sound" ? <Music aria-hidden /> : <TrendingUp aria-hidden />}
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-night/90 via-night/10 to-transparent" />
      {t.hasVideo && t.videoReady ? <TrendVideo trendId={t.id} title={t.title || "trend"} /> : null}
      {t.hasVideo && t.videoGaveUp ? (
        <a
          href={t.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Xem ${t.title || "trend"} trên ${sourceName}`}
          className="absolute inset-0 z-10 flex items-center justify-center focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset"
        >
          <Badge variant="solid">
            <ExternalLink aria-hidden /> Xem trên {sourceName}
          </Badge>
        </a>
      ) : null}

      <div className="pointer-events-none absolute top-2 left-2 z-20 flex flex-col items-start gap-1">
        {t.hasVideo && !t.videoReady && !t.videoGaveUp ? (
          <Badge variant="solid">
            <LoaderCircle className="animate-spin" aria-hidden /> Đang chuẩn bị video
          </Badge>
        ) : null}
        {t.isPinned ? (
          <Badge variant="brand">
            <Pin aria-hidden /> Ghim
          </Badge>
        ) : null}
        {t.heatScore >= HOT_THRESHOLD ? (
          <Badge variant="danger">
            <Flame aria-hidden /> Đang nóng
          </Badge>
        ) : null}
      </div>

      <button
        type="button"
        aria-label={t.saved ? "Bỏ lưu" : "Lưu trend"}
        aria-pressed={t.saved}
        className={cn(
          "absolute top-1.5 right-1.5 z-20 flex size-11 items-center justify-center rounded-full transition-colors focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none active:scale-95",
          t.saved ? "bg-brand text-night" : "bg-night/45 text-white hover:bg-night/60",
        )}
        onClick={() => onToggleSaved(t)}
      >
        {t.saved ? <BookmarkCheck className="size-5" aria-hidden /> : <Bookmark className="size-5" aria-hidden />}
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end gap-2 p-2.5 text-white">
        <div className="min-w-0 flex-1 pb-0.5">
          <p className="line-clamp-2 text-sm font-semibold">{t.title || "Không có tiêu đề"}</p>
          <p suppressHydrationWarning className="mt-0.5 truncate text-caption text-white/70">
            {meta}
          </p>
          {t.note ? <p className="mt-0.5 line-clamp-1 text-caption text-white/80">{t.note}</p> : null}
        </div>
        <div className="pointer-events-auto flex shrink-0 flex-col gap-1.5">
          {t.hasVideo ? (
            <Button
              type="button"
              size="icon"
              aria-label="Tải video về máy"
              title="Tải video về máy"
              loading={saving}
              disabled={busy}
              onClick={() => onDownload(trendVideoHref(t.id))}
            >
              {saving ? null : <Download aria-hidden />}
            </Button>
          ) : (
            <>
              <Button asChild variant="secondary" size="icon" aria-label="Xem trên TikTok">
                <a href={t.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden />
                </a>
              </Button>
              <Button asChild size="icon" aria-label="Mở trang tải">
                <Link href={`/download?url=${encodeURIComponent(t.url)}` as Route} prefetch={false}>
                  <Download aria-hidden />
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </article>
  );
});
