"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, TrendingUp, X } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { PageHeader } from "@/components/layout/page-header";
import { useSaveFile } from "@/lib/use-save-file";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip, ChipRow } from "@/components/ui/chip";
import { DateTimeline } from "@/components/ui/date-timeline";
import { EmptyState } from "@/components/ui/empty-state";
import { useIncrementalList } from "@/components/ui/incremental-list";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { extractCapcutLinks, parseCapcutLink } from "@/lib/capcut-links";
import { listTrendFeedAction, suggestTrendAction, toggleSavedTrendAction } from "../actions";
import { suggestTrendSchema, type SuggestTrendInput } from "../schemas";
import { unwrap } from "@/lib/result";
import { categoryFilterOptions, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { TrendCard, trendVideoHref, type FeedTrend } from "./trend-card";
import { useTrendCategories } from "./use-trend-categories";

type Tab = "capcut_edit" | "sound" | "saved";
type Range = "all" | "today" | "week";

const TABS = [
  { value: "capcut_edit", label: "Edit CapCut" },
  { value: "sound", label: "Nhạc" },
  { value: "saved", label: "Đã lưu" },
] as const satisfies readonly { value: Tab; label: string }[];

// Optional time filter; by default every published trend shows (docs/01-scope.md §12.2).
const RANGES = [
  { value: "all", label: "Mọi lúc" },
  { value: "today", label: "Hôm nay" },
  { value: "week", label: "7 ngày qua" },
] as const satisfies readonly { value: Range; label: string }[];

const GRID = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

const publishedAtOf = (trend: { publishedAt: Date | null }) => trend.publishedAt;

export function TrendFeed({ initialTab = "capcut_edit" }: { initialTab?: Tab }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [range, setRange] = useState<Range>("all");
  const [q, setQ] = useState("");
  const [suggesting, setSuggesting] = useState(false);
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
  const unpinned = useMemo(() => visible.filter((trend) => !trend.isPinned), [visible]);
  const ordered = useMemo(() => [...visible.filter((trend) => trend.isPinned), ...unpinned], [visible, unpinned]);
  const {
    visible: shown,
    hasMore,
    sentinelRef,
  } = useIncrementalList(ordered, `trends:${tab}:${range}:${activeCategory}:${q.trim()}`, 24);

  const download = useCallback((href: string) => void save(href, "video", "video.mp4"), [save]);

  // The bookmark flips at once; the server confirms in the background and a failure flips it back.
  const toggleSaved = useCallback(
    async (trend: FeedTrend) => {
      const flip = (saved: boolean) =>
        queryClient.setQueriesData<FeedTrend[]>({ queryKey: ["trends"] }, (rows) =>
          rows?.map((row) => (row.id === trend.id ? { ...row, saved } : row)),
        );
      flip(!trend.saved);
      const result = await toggleSavedTrendAction({ trendId: trend.id });
      if (!result.ok) {
        flip(trend.saved);
        toast.error(result.error.message);
        return;
      }
      toast.success(result.data.saved ? "Đã lưu trend." : "Đã bỏ lưu.");
      void queryClient.invalidateQueries({ queryKey: ["trends"] });
    },
    [queryClient],
  );

  return (
    <div className="flex flex-col gap-3.5">
      <PageHeader
        title="Trend"
        description="Video CapCut và nhạc đang hot, chọn lọc mỗi ngày."
        action={
          <Button type="button" variant="secondary" onClick={() => setSuggesting(true)}>
            <Plus aria-hidden />
            Gợi ý trend
          </Button>
        }
      />

      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="relative md:max-w-sm md:flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Tìm trend, tác giả, tên nhạc"
            aria-label="Tìm trend"
            className="rounded-full pr-11 pl-11"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Xóa từ khóa"
              className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
        <SegmentedControl options={TABS} value={tab} onChange={setTab} label="Loại trend" className="md:w-96" />
      </div>

      {categoryOptions.length > 2 ? (
        <ChipRow label="Lọc theo danh mục">
          {categoryOptions.map((option) => (
            <Chip key={option.value} active={activeCategory === option.value} onClick={() => setCategory(option.value)}>
              {option.label}
            </Chip>
          ))}
        </ChipRow>
      ) : null}

      <div className="flex min-h-10 items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted">
          {query.data ? `${visible.length} trend` : ""}
        </p>
        {tab !== "saved" ? (
          <Select
            aria-label="Thời gian"
            value={range}
            onChange={(event) => setRange(event.target.value as Range)}
            className="h-10 w-auto rounded-full text-sm"
          >
            {RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        ) : null}
      </div>

      {query.isPending ? (
        <div className={GRID}>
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
                    ? "Hôm nay chưa có trend mới. Chọn Mọi lúc để xem tất cả."
                    : range === "week"
                      ? "7 ngày qua chưa có trend mới. Chọn Mọi lúc để xem tất cả."
                      : "Chưa có trend nào."
            }
          />
        </Card>
      ) : (
        <div className={query.isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <DateTimeline
            items={shown.filter((trend) => !trend.isPinned)}
            allItems={unpinned}
            pinned={shown.filter((trend) => trend.isPinned)}
            getDate={publishedAtOf}
            renderItems={(items) => (
              <ul className={GRID}>
                {items.map((trend) => (
                  <li key={trend.id}>
                    <TrendCard
                      trend={trend}
                      saving={savingHref === trendVideoHref(trend.id)}
                      busy={saving}
                      onDownload={download}
                      onToggleSaved={toggleSaved}
                    />
                  </li>
                ))}
              </ul>
            )}
          />
          {hasMore ? <div ref={sentinelRef} aria-hidden className="h-px" /> : null}
        </div>
      )}

      <Sheet
        open={suggesting}
        onOpenChange={setSuggesting}
        title="Gợi ý trend cho team"
        description="Dán link video TikTok hoặc mẫu CapCut đang lên. Admin sẽ duyệt và đăng lên mục Trend."
      >
        <SuggestTrendForm onDone={() => setSuggesting(false)} />
      </Sheet>
    </div>
  );
}

function SuggestTrendForm({ onDone }: { onDone: () => void }) {
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SuggestTrendInput>({
    resolver: zodResolver(suggestTrendSchema),
    defaultValues: { url: "", type: "capcut_edit", note: "" },
  });

  const urlValue = useWatch({ control, name: "url" }) ?? "";
  const isCapcut = Boolean(parseCapcutLink(urlValue) || extractCapcutLinks(urlValue).length > 0);

  const onSubmit = handleSubmit(async (values) => {
    const result = await suggestTrendAction({
      ...values,
      type: isCapcut ? "capcut_edit" : values.type,
    });
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) {
        setError(name as keyof SuggestTrendInput, { message });
      }
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Đã gửi gợi ý trend chờ admin duyệt.");
    onDone();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="suggest-trend-url">Link TikTok hoặc mẫu CapCut</Label>
        <Input
          id="suggest-trend-url"
          inputMode="url"
          autoCapitalize="none"
          placeholder="https://www.tiktok.com/@... hoặc https://www.capcut.com/tv2/..."
          {...register("url")}
          aria-invalid={Boolean(errors.url)}
          aria-describedby={errors.url ? "suggest-trend-url-error" : undefined}
        />
        <FieldError id="suggest-trend-url-error">{errors.url?.message}</FieldError>
      </div>
      {!isCapcut ? (
        <div>
          <Label htmlFor="suggest-trend-type">Loại trend</Label>
          <Select id="suggest-trend-type" {...register("type")}>
            <option value="capcut_edit">Edit CapCut</option>
            <option value="sound">Nhạc</option>
          </Select>
        </div>
      ) : null}
      <div>
        <Label htmlFor="suggest-trend-note">Ghi chú ngắn (không bắt buộc)</Label>
        <Textarea
          id="suggest-trend-note"
          rows={2}
          placeholder="Ví dụ: Đang lên ở VN, kiểu giật beat dễ làm"
          {...register("note")}
          aria-invalid={Boolean(errors.note)}
          aria-describedby={errors.note ? "suggest-trend-note-error" : undefined}
        />
        <FieldError id="suggest-trend-note-error">{errors.note?.message}</FieldError>
      </div>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Gửi gợi ý
      </Button>
    </form>
  );
}
