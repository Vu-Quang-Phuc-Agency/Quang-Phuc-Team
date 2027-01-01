"use client";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Pin, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Chip, ChipRow } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryFilterOptions, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { fileImageUrl } from "@/lib/image-url";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { listGuidesAction } from "../actions";
import { useGuideCategories } from "./use-guide-categories";

export function GuideLibrary({ initialQuery = "" }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const debouncedQ = useDebouncedValue(q.trim(), 250);
  const query = useQuery({
    queryKey: ["guides", debouncedQ],
    queryFn: async () => unwrap(await listGuidesAction({ q: debouncedQ || undefined })),
  });
  const allRows = useMemo(() => query.data ?? [], [query.data]);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const categories = useGuideCategories();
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
        <h1 className="text-h1 font-bold">Hướng dẫn Edit</h1>
        <p className="mt-1 text-sm text-body">Video hướng dẫn thực hành do quản trị viên cập nhật.</p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Tìm video hướng dẫn..."
          aria-label="Tìm video hướng dẫn"
          className="rounded-full pl-11"
        />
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

      {query.isPending ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="aspect-video w-full rounded-lg" />
          <Skeleton className="aspect-video w-full rounded-lg" />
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
            icon={Clapperboard}
            text={debouncedQ ? `Không có video nào khớp “${debouncedQ}”.` : "Chưa có video hướng dẫn nào được đăng."}
          />
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/guides/${row.id}` as Route}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
              >
                <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-night">
                  {row.thumbnailFileId ? (
                    // eslint-disable-next-line @next/next/no-img-element -- our own file route
                    <img
                      src={fileImageUrl(row.thumbnailFileId, 1080)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <Clapperboard className="size-10 text-white/70" aria-hidden />
                  )}
                  {row.isPinned ? (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-night/80 px-2 py-1 text-caption font-semibold text-white">
                      <Pin className="size-3.5" aria-hidden /> Nổi bật
                    </span>
                  ) : null}
                </span>
                <span className="flex flex-1 flex-col gap-1.5 p-4">
                  <span className="line-clamp-2 text-sm font-semibold text-ink">{row.title}</span>
                  <span className="line-clamp-2 text-caption text-muted">
                    {row.description || "Mở video để xem hướng dẫn chi tiết."}
                  </span>
                  <span className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <Badge variant={row.videoKind === "embed" ? "brand" : "solid"}>
                      {row.videoKind === "embed" ? "Link ngoài" : "Video"}
                    </Badge>
                    <span suppressHydrationWarning className="text-caption text-muted">
                      Cập nhật {formatRelative(row.updatedAt)}
                    </span>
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
