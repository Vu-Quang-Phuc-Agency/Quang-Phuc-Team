"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Plus, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { parseTikTokHandle } from "@/lib/tiktok-link";
import {
  ITEMS_PER_SOURCE_OPTIONS,
  MAX_AGE_DAY_OPTIONS,
  MAX_HASHTAGS,
  MAX_WATCHLIST_AUTHORS,
  MIN_VIEWS_OPTIONS,
  normalizeHashtag,
  SUGGESTED_TIKTOK_HASHTAGS,
  type TikTokTrendConfig,
} from "@/lib/tiktok-trend-config";
import { getTikTokTrendConfigAction, updateTikTokTrendConfigAction } from "../actions";

/** Admin configuration card for TikTok Trend Radar on /admin/trends (docs/01-scope.md §14). */
export function TikTokScanConfigCard() {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["trend-tiktok-config"],
    queryFn: async () => unwrap(await getTikTokTrendConfigAction({})),
  });

  const data = query.data;
  const enabledCount = data ? data.config.hashtags.filter((h) => h.enabled).length : 0;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal className="size-4 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0">
            <h2 className="text-h3 font-semibold text-ink">Cấu hình quét TikTok</h2>
            {data ? (
              <p className="text-caption text-muted">
                {enabledCount} hashtag bật · tối thiểu{" "}
                {data.config.minViews === 0 ? "0" : formatNumber(data.config.minViews)} view · {data.config.maxAgeDays}{" "}
                ngày
                {data.config.autoScanEnabled ? " · tự quét 08:00 & 20:00" : " · chỉ quét tay"}
              </p>
            ) : null}
          </div>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={() => setOpen((v) => !v)}>
          {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
          {open ? "Thu gọn" : "Chỉnh cấu hình"}
        </Button>
      </div>

      {!open ? null : query.isPending ? (
        <Skeleton className="h-32 w-full rounded-md" />
      ) : !data ? (
        <p role="alert" className="text-sm text-danger-ink">
          {query.error?.message ?? "Không tải được cấu hình quét."}
        </p>
      ) : (
        <ConfigForm key={JSON.stringify(data.config)} initial={data.config} aiConfigured={data.aiConfigured} />
      )}
    </Card>
  );
}

function ConfigForm({ initial, aiConfigured }: { initial: TikTokTrendConfig; aiConfigured: boolean }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<TikTokTrendConfig>(initial);
  const [tagInput, setTagInput] = useState("");
  const [authorInput, setAuthorInput] = useState("");
  const [saving, setSaving] = useState(false);

  const addTag = (raw: string) => {
    const tag = normalizeHashtag(raw);
    if (!tag) {
      toast.error("Hashtag chỉ gồm chữ, số hoặc gạch dưới (2–40 ký tự).");
      return;
    }
    if (draft.hashtags.some((h) => h.tag === tag)) {
      toast.info(`Hashtag #${tag} đã có trong danh sách.`);
      setTagInput("");
      return;
    }
    if (draft.hashtags.length >= MAX_HASHTAGS) {
      toast.error(`Tối đa ${MAX_HASHTAGS} hashtag.`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      hashtags: [...prev.hashtags, { tag, challengeId: null, enabled: true }],
    }));
    setTagInput("");
  };

  const addAuthor = (raw: string) => {
    const handle = parseTikTokHandle(raw)?.toLowerCase();
    if (!handle) {
      toast.error("Hãy nhập @username hoặc link kênh TikTok hợp lệ.");
      return;
    }
    if (draft.watchlistAuthors.includes(handle)) {
      toast.info(`Kênh @${handle} đã có trong danh sách.`);
      setAuthorInput("");
      return;
    }
    if (draft.watchlistAuthors.length >= MAX_WATCHLIST_AUTHORS) {
      toast.error(`Tối đa ${MAX_WATCHLIST_AUTHORS} kênh ưu tiên.`);
      return;
    }
    setDraft((prev) => ({ ...prev, watchlistAuthors: [...prev.watchlistAuthors, handle] }));
    setAuthorInput("");
  };

  const suggestions = SUGGESTED_TIKTOK_HASHTAGS.filter((tag) => !draft.hashtags.some((h) => h.tag === tag));

  const save = async () => {
    setSaving(true);
    try {
      const result = await updateTikTokTrendConfigAction(draft);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Đã lưu cấu hình quét TikTok.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["trend-tiktok-config"] }),
        queryClient.invalidateQueries({ queryKey: ["trend-scan-status"] }),
      ]);
    } catch {
      toast.error("Không lưu được cấu hình. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-line pt-3">
      <section className="flex flex-col gap-2">
        <Label htmlFor="trend-add-tag">
          Hashtag theo dõi ({draft.hashtags.length}/{MAX_HASHTAGS})
        </Label>
        <div className="flex gap-2">
          <Input
            id="trend-add-tag"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag(tagInput);
              }
            }}
            placeholder="Ví dụ: #capcutvn hoặc editcapcut"
            className="flex-1"
          />
          <Button type="button" variant="secondary" onClick={() => addTag(tagInput)}>
            <Plus aria-hidden /> Thêm
          </Button>
        </div>

        {draft.hashtags.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {draft.hashtags.map((entry) => (
              <li
                key={entry.tag}
                className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm"
              >
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-ink"
                    checked={entry.enabled}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        hashtags: prev.hashtags.map((h) =>
                          h.tag === entry.tag ? { ...h, enabled: e.target.checked } : h,
                        ),
                      }))
                    }
                  />
                  <span className={entry.enabled ? "font-medium text-ink" : "text-muted line-through"}>
                    #{entry.tag}
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`Xóa hashtag ${entry.tag}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      hashtags: prev.hashtags.filter((h) => h.tag !== entry.tag),
                    }))
                  }
                  className="ml-0.5 rounded-full p-1 text-muted hover:bg-card hover:text-danger-ink"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-caption text-muted">Chưa có hashtag nào. Thêm ít nhất 1 hashtag để quét TikTok.</p>
        )}

        {suggestions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-caption text-muted">Gợi ý nhanh:</span>
            {suggestions.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => addTag(tag)}
                className="rounded-full border border-line bg-card px-2.5 py-1 text-caption text-body hover:bg-surface hover:text-ink"
              >
                + #{tag}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="trend-add-author">
          Kênh TikTok ưu tiên ({draft.watchlistAuthors.length}/{MAX_WATCHLIST_AUTHORS})
        </Label>
        <div className="flex gap-2">
          <Input
            id="trend-add-author"
            value={authorInput}
            onChange={(e) => setAuthorInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addAuthor(authorInput);
              }
            }}
            placeholder="@username hoặc link kênh TikTok"
            className="flex-1"
          />
          <Button type="button" variant="secondary" onClick={() => addAuthor(authorInput)}>
            <Plus aria-hidden /> Thêm
          </Button>
        </div>
        <p className="text-caption text-muted">
          Video của các kênh ưu tiên luôn được giữ khi quét (không bị loại bởi ngưỡng view hoặc bộ lọc AI).
        </p>
        {draft.watchlistAuthors.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {draft.watchlistAuthors.map((handle) => (
              <li
                key={handle}
                className="flex min-h-9 items-center gap-1 rounded-full border border-line bg-surface px-3 text-sm text-ink"
              >
                <span>@{handle}</span>
                <button
                  type="button"
                  aria-label={`Xóa kênh ${handle}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      watchlistAuthors: prev.watchlistAuthors.filter((item) => item !== handle),
                    }))
                  }
                  className="ml-0.5 rounded-full p-1 text-muted hover:bg-card hover:text-danger-ink"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="trend-max-age">Đăng trong</Label>
          <Select
            id="trend-max-age"
            value={String(draft.maxAgeDays)}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, maxAgeDays: Number(e.target.value) as TikTokTrendConfig["maxAgeDays"] }))
            }
          >
            {MAX_AGE_DAY_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {days} ngày gần nhất
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="trend-min-views">Lượt xem tối thiểu</Label>
          <Select
            id="trend-min-views"
            value={String(draft.minViews)}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, minViews: Number(e.target.value) as TikTokTrendConfig["minViews"] }))
            }
          >
            {MIN_VIEWS_OPTIONS.map((views) => (
              <option key={views} value={views}>
                {views === 0 ? "Không lọc view" : `Từ ${formatNumber(views)} view`}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="trend-items-source">Tối đa mỗi hashtag</Label>
          <Select
            id="trend-items-source"
            value={String(draft.itemsPerSource)}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                itemsPerSource: Number(e.target.value) as TikTokTrendConfig["itemsPerSource"],
              }))
            }
          >
            {ITEMS_PER_SOURCE_OPTIONS.map((count) => (
              <option key={count} value={count}>
                {count} video / hashtag
              </option>
            ))}
          </Select>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 py-2 text-sm text-ink">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-brand-ink"
            checked={draft.autoScanEnabled}
            onChange={(e) => setDraft((prev) => ({ ...prev, autoScanEnabled: e.target.checked }))}
          />
          <span>
            <span className="font-medium">Tự động quét sáng &amp; tối (08:00 và 20:00 giờ VN)</span>
            <span className="block text-caption text-muted">
              Chạy ngầm ngay trên máy chủ web, vẫn bấm &quot;Quét TikTok&quot; thủ công bất cứ lúc nào.
            </span>
          </span>
        </label>

        <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 py-2 text-sm text-ink">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-brand-ink"
            checked={draft.autoDetectSounds}
            onChange={(e) => setDraft((prev) => ({ ...prev, autoDetectSounds: e.target.checked }))}
          />
          <span>
            <span className="font-medium">Tự gom Trend Nhạc vào tab Nhạc</span>
            <span className="block text-caption text-muted">
              Tự phát hiện âm thanh xuất hiện từ 2 video VN mới trở lên và đưa vào mục Nhạc.
            </span>
          </span>
        </label>

        <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 py-2 text-sm text-ink">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-brand-ink"
            checked={draft.aiFilterEnabled}
            onChange={(e) => setDraft((prev) => ({ ...prev, aiFilterEnabled: e.target.checked }))}
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5 font-medium">
              AI tự lọc rác &amp; gắn danh mục (0đ)
              {!aiConfigured ? <Badge variant="neutral">Chưa có khóa AI</Badge> : null}
            </span>
            <span className="block text-caption text-muted">
              {aiConfigured
                ? "Dùng khóa Chat AI miễn phí để lọc video bán hàng/tin tức và tự gán danh mục Trend."
                : "Sẽ tự hoạt động ngay khi admin thêm ít nhất 1 khóa Chat AI (Groq / Gemini / OpenRouter) trong Cài đặt."}
            </span>
          </span>
        </label>
      </section>

      <div className="flex justify-end">
        <Button type="button" loading={saving} onClick={() => void save()}>
          Lưu cấu hình
        </Button>
      </div>
    </div>
  );
}
