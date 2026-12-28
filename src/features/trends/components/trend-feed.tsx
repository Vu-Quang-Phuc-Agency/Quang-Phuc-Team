"use client";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  Download,
  ExternalLink,
  Hash,
  Link2,
  Flame,
  LoaderCircle,
  Music,
  Pin,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { useSaveFile } from "@/lib/use-save-file";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DateTimeline } from "@/components/ui/date-timeline";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { HOT_THRESHOLD } from "../heat";
import { GEMINI_SOURCE } from "../schemas";
import { listTrendFeedAction, toggleSavedTrendAction } from "../actions";
import { cn } from "@/lib/utils";
import { unwrap } from "@/lib/result";
import { categoryFilterOptions, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { formatCompact, formatRelative } from "@/lib/format";
import { TrendVideo } from "./trend-video";
import { useTrendCategories } from "./use-trend-categories";

type Tab = "capcut_edit" | "sound" | "hashtag" | "saved";
type Range = "all" | "today" | "week";

const TABS = [
  { value: "capcut_edit", label: "Edit CapCut" },
  { value: "sound", label: "Nhạc" },
  { value: "hashtag", label: "Hashtag" },
  { value: "saved", label: "Đã lưu" },
] as const satisfies readonly { value: Tab; label: string }[];

// Optional time filter; by default every published trend shows (docs/01-scope.md §12.2).
const RANGES = [
  { value: "all", label: "Mọi lúc" },
  { value: "today", label: "Hôm nay" },
  { value: "week", label: "7 ngày qua" },
] as const satisfies readonly { value: Range; label: string }[];

const publishedAtOf = (trend: { publishedAt: Date | null }) => trend.publishedAt;

export function TrendFeed({ initialTab = "capcut_edit" }: { initialTab?: Tab }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [range, setRange] = useState<Range>("all");
  const [q, setQ] = useState("");
  const { save, savingHref, saving } = useSaveFile();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const categories = useTrendCategories();

  const query = useQuery({
    queryKey: ["trends", tab, range],
    queryFn: async () => unwrap(await listTrendFeedAction({ type: tab, range })),
    placeholderData: keepPreviousData,
  });

  const allRows = useMemo(() => query.data ?? [], [query.data]);
  const categoryOptions = useMemo(
    () => categoryFilterOptions(categories, allRows, { hideEmpty: true }),
    [categories, allRows],
  );
  const activeCategory = categoryOptions.some((option) => option.value === category) ? category : "all";

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return allRows.filter((trend) => {
      if (!matchesCategory(categories, trend.categoryId, activeCategory)) return false;
      if (!needle) return true;
      return [trend.title, trend.author, trend.note, trend.soundName]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(needle));
    });
  }, [allRows, q, categories, activeCategory]);
  const pinned = useMemo(() => visible.filter((trend) => trend.isPinned), [visible]);
  const unpinned = useMemo(() => visible.filter((trend) => !trend.isPinned), [visible]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Trend"
        description="Video CapCut và âm thanh đang hot trên TikTok Việt Nam, được đội ngũ chọn lọc mỗi ngày."
      />

      <div className="flex flex-col gap-3 rounded-lg border border-line bg-card p-3.5 shadow-card">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Tìm trend, tác giả hoặc tên nhạc"
            aria-label="Tìm trend"
            className="rounded-full pr-11 pl-11"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Xóa từ khóa"
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        <SegmentedControl
          options={TABS}
          value={tab}
          onChange={setTab}
          label="Loại trend"
          className="[scrollbar-width:none] overflow-x-auto"
        />
        {tab !== "saved" ? (
          <div className="flex items-center gap-2">
            <label htmlFor="trend-range" className="shrink-0 text-sm font-semibold text-ink">
              Thời gian
            </label>
            <Select
              id="trend-range"
              value={range}
              onChange={(event) => setRange(event.target.value as Range)}
              className="h-11 min-w-0 flex-1 sm:max-w-56"
            >
              {RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>

      {categoryOptions.length > 2 ? (
        <div role="group" aria-label="Lọc theo danh mục" className="flex flex-wrap gap-2">
          {categoryOptions.map((option) => (
            <Chip key={option.value} active={activeCategory === option.value} onClick={() => setCategory(option.value)}>
              {option.label}
            </Chip>
          ))}
        </div>
      ) : null}

      {query.isPending ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-[9/16] w-full rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <QueryError message={query.error.message} onRetry={() => query.refetch()} />
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={TrendingUp}
            text={
              q.trim()
                ? `Không có trend nào khớp “${q.trim()}”.`
                : tab === "saved"
                  ? "Bạn chưa lưu trend nào."
                  : range === "today"
                    ? "Hôm nay chưa có trend mới. Chọn Thời gian: Mọi lúc để xem tất cả."
                    : range === "week"
                      ? "7 ngày qua chưa có trend mới. Chọn Thời gian: Mọi lúc để xem tất cả."
                      : "Chưa có trend nào."
            }
          />
        </Card>
      ) : (
        <>
          <p aria-live="polite" className="text-caption text-muted">
            {visible.length} trend{visible.length === 1 ? "" : "s"} phù hợp
          </p>
          <DateTimeline
            items={unpinned}
            pinned={pinned}
            getDate={publishedAtOf}
            renderItems={(items) => (
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                {items.map((t) => {
                  const isVideoCard = t.hasVideo;
                  // Gemini trends without a confirmed video: a text card (docs/02-design-system.md v7.5).
                  const isTextCard = !t.hasVideo && t.source === GEMINI_SOURCE;
                  return (
                    <li key={t.id}>
                      <article className="group relative aspect-[9/16] overflow-hidden rounded-lg border border-line bg-surface shadow-card transition-transform duration-200 active:scale-[0.98]">
                        {t.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- remote thumbnail
                          <img
                            src={t.coverUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : isTextCard ? null : (
                          <div className="flex size-full items-center justify-center text-muted">
                            {t.type === "sound" ? <Music aria-hidden /> : <TrendingUp aria-hidden />}
                          </div>
                        )}
                        {isTextCard ? (
                          <div className="absolute inset-x-0 top-14 bottom-28 flex flex-col gap-2 overflow-hidden px-3 text-ink">
                            <span className="flex size-9 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
                              {t.type === "sound" ? (
                                <Music className="size-4" aria-hidden />
                              ) : t.type === "hashtag" ? (
                                <Hash className="size-4" aria-hidden />
                              ) : (
                                <TrendingUp className="size-4" aria-hidden />
                              )}
                            </span>
                            {t.description ? (
                              <p className="line-clamp-6 text-caption text-body">{t.description}</p>
                            ) : null}
                          </div>
                        ) : null}
                        {isTextCard ? null : (
                          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-night/90 via-night/15 to-transparent" />
                        )}
                        {isVideoCard && t.videoReady ? <TrendVideo trendId={t.id} title={t.title || "trend"} /> : null}

                        <div className="pointer-events-none absolute top-2 left-2 z-20 flex flex-col items-start gap-1">
                          {isVideoCard && !t.videoReady && !t.videoGaveUp ? (
                            <Badge variant="solid">
                              <LoaderCircle className="animate-spin" aria-hidden /> Đang chuẩn bị video
                            </Badge>
                          ) : null}
                          {t.isPinned ? (
                            <Badge variant="brand">
                              <Pin aria-hidden /> Ghim
                            </Badge>
                          ) : null}
                          {t.source === GEMINI_SOURCE ? <Badge variant="neutral">Từ tìm kiếm</Badge> : null}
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
                            "absolute top-2 right-2 z-20 flex size-11 items-center justify-center rounded-full ring-1 ring-white/40 backdrop-blur-md transition-colors focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none active:scale-95",
                            t.saved ? "bg-brand text-night" : "bg-night/25 text-white hover:bg-night/40",
                          )}
                          onClick={async () => {
                            const result = await toggleSavedTrendAction({ trendId: t.id });
                            if (result.ok) {
                              toast.success(result.data.saved ? "Đã lưu trend." : "Đã bỏ lưu.");
                              await queryClient.invalidateQueries({ queryKey: ["trends"] });
                            } else toast.error(result.error.message);
                          }}
                        >
                          {t.saved ? (
                            <BookmarkCheck className="size-4" aria-hidden />
                          ) : (
                            <Bookmark className="size-4" aria-hidden />
                          )}
                        </button>

                        <div
                          className={cn(
                            "pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3",
                            isTextCard ? "text-ink" : "text-white",
                          )}
                        >
                          <p className="line-clamp-2 text-sm font-semibold">{t.title || "Không có tiêu đề"}</p>
                          <p
                            className={cn("mt-0.5 truncate text-caption", isTextCard ? "text-muted" : "text-white/70")}
                          >
                            {isTextCard
                              ? formatRelative(t.publishedAt ?? t.firstSeenAt)
                              : isVideoCard
                                ? t.useCount !== null
                                  ? `${formatCompact(t.useCount)} lượt dùng`
                                  : formatRelative(t.publishedAt ?? t.firstSeenAt)
                                : `${t.author ? `@${t.author} · ` : ""}${formatRelative(t.publishedAt ?? t.firstSeenAt)}`}
                          </p>
                          {t.note ? <p className="mt-0.5 line-clamp-1 text-caption text-white/80">{t.note}</p> : null}
                          <div className="pointer-events-auto mt-2 flex items-center gap-1.5">
                            {isVideoCard ? (
                              <Button
                                type="button"
                                size="sm"
                                className="min-w-0 flex-1 px-2"
                                aria-label="Tải video về máy"
                                loading={savingHref === `/api/trends/${t.id}/video?download=1`}
                                disabled={saving}
                                onClick={() => void save(`/api/trends/${t.id}/video?download=1`, "video", "video.mp4")}
                              >
                                {savingHref === `/api/trends/${t.id}/video?download=1` ? null : (
                                  <Download aria-hidden />
                                )}
                                Tải video
                              </Button>
                            ) : isTextCard ? (
                              <>
                                <Button asChild size="sm" className="min-w-0 flex-1 px-2">
                                  <a href={t.url} target="_blank" rel="noopener noreferrer">
                                    Mở TikTok
                                  </a>
                                </Button>
                                {t.sourceUrl ? (
                                  <Button
                                    asChild
                                    variant="secondary"
                                    size="sm"
                                    className="size-11 shrink-0 px-0"
                                    aria-label="Xem nguồn"
                                  >
                                    <a href={t.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                                      <Link2 aria-hidden />
                                    </a>
                                  </Button>
                                ) : null}
                              </>
                            ) : (
                              <>
                                <Button asChild size="sm" className="min-w-0 flex-1 px-2">
                                  <Link href={`/download?url=${encodeURIComponent(t.url)}` as Route}>
                                    <Download aria-hidden />
                                    Tải
                                  </Link>
                                </Button>
                                <Button
                                  asChild
                                  variant="secondary"
                                  size="sm"
                                  className="size-11 shrink-0 px-0"
                                  aria-label="Xem trên TikTok"
                                >
                                  <a href={t.url} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink aria-hidden />
                                  </a>
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
          />
        </>
      )}
    </div>
  );
}
