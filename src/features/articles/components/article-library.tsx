"use client";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, FileText, Paperclip, Pin, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Chip, ChipRow } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryFilterOptions, categoryLabel, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { fileImageUrl } from "@/lib/image-url";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { listArticlesAction } from "../actions";
import { useArticleCategories } from "./use-article-categories";

export function ArticleLibrary({ initialQuery = "" }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const categories = useArticleCategories();
  const debouncedQ = useDebouncedValue(q.trim(), 250);
  const query = useQuery({
    queryKey: ["articles", debouncedQ],
    queryFn: async () => unwrap(await listArticlesAction({ q: debouncedQ || undefined })),
  });
  const allRows = useMemo(() => query.data ?? [], [query.data]);
  const categoryOptions = useMemo(
    () => categoryFilterOptions(categories, allRows, { hideEmpty: true }),
    [categories, allRows],
  );
  const activeCategory = categoryOptions.some((option) => option.value === category) ? category : "all";
  const rows = useMemo(
    () => allRows.filter((row) => matchesCategory(categories, row.categoryId, activeCategory)),
    [allRows, categories, activeCategory],
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-h1 font-bold">Tư liệu quý</h1>
        <p className="mt-1 text-sm text-body">Kiến thức cơ bản về mẫu CapCut, mẹo hay và cách xử lý lỗi cho creator.</p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Tìm bài viết..."
            aria-label="Tìm bài viết"
            className="rounded-full pl-11"
          />
        </div>
        {categoryOptions.length > 2 ? (
          <ChipRow label="Lọc theo danh mục">
            {categoryOptions.map((filter) => (
              <Chip
                key={filter.value}
                active={activeCategory === filter.value}
                onClick={() => setCategory(filter.value)}
              >
                {filter.label}
              </Chip>
            ))}
          </ChipRow>
        ) : null}
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookMarked}
            text={debouncedQ ? `Không có bài viết nào khớp “${debouncedQ}”.` : "Chưa có bài viết nào được đăng."}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/articles/${row.slug}` as Route}
                className="flex gap-3 rounded-lg border border-line bg-card p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
              >
                {row.coverFileId ? (
                  // eslint-disable-next-line @next/next/no-img-element -- our own file route
                  <img
                    src={fileImageUrl(row.coverFileId, 480)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="hidden aspect-[4/3] w-24 shrink-0 rounded-sm object-cover sm:block"
                  />
                ) : (
                  <span className="hidden aspect-[4/3] w-24 shrink-0 items-center justify-center rounded-sm bg-surface sm:flex">
                    <FileText className="size-6 text-muted" aria-hidden />
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="brand">{categoryLabel(categories, row.categoryId)}</Badge>
                    {row.isPinned ? (
                      <Badge variant="brand">
                        <Pin aria-hidden /> Nổi bật
                      </Badge>
                    ) : null}
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold text-ink">{row.title}</span>
                  {row.summary ? <span className="line-clamp-2 text-caption text-muted">{row.summary}</span> : null}
                  <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-caption text-muted">
                    <span>Cập nhật {formatDate(row.contentUpdatedAt)}</span>
                    {row.attachmentCount > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="size-3.5" aria-hidden /> {row.attachmentCount} tệp
                      </span>
                    ) : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
