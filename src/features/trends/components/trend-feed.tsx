"use client";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck, BookOpen, Download, ExternalLink, Flame, Music, Pin, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { HOT_THRESHOLD } from "../heat";
import { listTrendFeedAction, toggleSavedTrendAction } from "../actions";
import { cn } from "@/lib/utils";
import { unwrap } from "@/lib/result";
import { formatRelative } from "@/lib/format";

type Tab = "capcut_edit" | "sound" | "saved";
type Range = "today" | "week";

const TABS = [
  { value: "capcut_edit", label: "Edit CapCut" },
  { value: "sound", label: "Nhạc" },
  { value: "saved", label: "Đã lưu" },
] as const satisfies readonly { value: Tab; label: string }[];

const RANGES = [
  { value: "today", label: "Hôm nay" },
  { value: "week", label: "7 ngày" },
] as const satisfies readonly { value: Range; label: string }[];

function isCapcutUrl(url: string) {
  return url.startsWith("https://www.capcut.com/");
}

export function TrendFeed({ initialTab = "capcut_edit" }: { initialTab?: Tab }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [range, setRange] = useState<Range>("today");

  const query = useQuery({
    queryKey: ["trends", tab, range],
    queryFn: async () => unwrap(await listTrendFeedAction({ type: tab, range })),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h1 font-bold">Trend</h1>
        <p className="mt-1 text-sm text-body">
          Video CapCut đang hot trên TikTok Việt Nam, được đội ngũ chọn lọc mỗi ngày.
        </p>
      </div>

      <SegmentedControl options={TABS} value={tab} onChange={setTab} label="Loại trend" />

      {tab !== "saved" ? (
        <div role="group" aria-label="Khoảng thời gian" className="flex gap-2">
          {RANGES.map((r) => (
            <Chip key={r.value} active={range === r.value} onClick={() => setRange(r.value)}>
              {r.label}
            </Chip>
          ))}
        </div>
      ) : null}

      {query.isPending ? (
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="aspect-[9/16] w-full rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <QueryError message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={TrendingUp}
            text={tab === "saved" ? "Bạn chưa lưu trend nào." : "Chưa có trend nào trong khoảng thời gian này."}
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {query.data.map((t) => (
            <li key={t.id}>
              <article className="group relative aspect-[9/16] overflow-hidden rounded-lg border border-glass-line bg-surface shadow-card transition-transform duration-200 active:scale-[0.98]">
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
                ) : (
                  <div className="flex size-full items-center justify-center text-muted">
                    {t.type === "sound" ? <Music aria-hidden /> : <TrendingUp aria-hidden />}
                  </div>
                )}
                <div className="absolute inset-0 bg-linear-to-t from-night/90 via-night/15 to-transparent" />

                <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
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
                    "absolute top-2 right-2 flex size-11 items-center justify-center rounded-full ring-1 ring-white/40 backdrop-blur-md transition-colors focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none active:scale-95",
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

                <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <p className="line-clamp-2 text-sm font-semibold">{t.title || "Không có tiêu đề"}</p>
                  <p className="mt-0.5 truncate text-caption text-white/70">
                    {t.author ? `@${t.author} · ` : ""}
                    {formatRelative(t.firstSeenAt)}
                  </p>
                  {t.note ? <p className="mt-0.5 line-clamp-1 text-caption text-white/80">{t.note}</p> : null}
                  {t.skillSlug ? (
                    <Link
                      href={`/hoc/${t.skillSlug}` as Route}
                      className="mt-1.5 flex items-center gap-1 truncate text-caption font-semibold text-white/90 underline-offset-2 hover:underline"
                    >
                      <BookOpen className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">Cách làm: {t.skillTitle}</span>
                    </Link>
                  ) : null}
                  <div className="mt-2 flex items-center gap-1.5">
                    {isCapcutUrl(t.url) ? (
                      <Button asChild size="sm" className="min-w-0 flex-1 px-2">
                        <a
                          href={t.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Mở mẫu CapCut trên TikTok"
                        >
                          <ExternalLink aria-hidden />
                          Mở mẫu
                        </a>
                      </Button>
                    ) : (
                      <>
                        <Button asChild size="sm" className="min-w-0 flex-1 px-2">
                          <Link href={`/tai?url=${encodeURIComponent(t.url)}` as Route}>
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
          ))}
        </ul>
      )}
    </div>
  );
}
