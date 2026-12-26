"use client";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, FileText, Pin, Plus, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryFilterOptions, categoryLabel, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listAdminArticlesAction } from "../actions";
import { ARTICLE_STATUS_LABEL } from "../schemas";
import { useArticleCategories } from "./use-article-categories";

type StatusFilter = "all" | "published" | "draft" | "hidden";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "published", label: "Đã đăng" },
  { value: "draft", label: "Nháp" },
  { value: "hidden", label: "Đã ẩn" },
];

export function AdminArticleList({ categoryManager }: { categoryManager?: ReactNode }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const categories = useArticleCategories();
  const query = useQuery({
    queryKey: ["articles-admin"],
    queryFn: async () => unwrap(await listAdminArticlesAction({})),
  });
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(
    () => ({
      all: rows.length,
      published: rows.filter((row) => row.status === "published").length,
      draft: rows.filter((row) => row.status === "draft").length,
      hidden: rows.filter((row) => row.status === "hidden").length,
    }),
    [rows],
  );
  const categoryOptions = useMemo(
    () => categoryFilterOptions(categories, rows, { hideEmpty: false, allLabel: "Mọi danh mục" }),
    [categories, rows],
  );
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (!matchesCategory(categories, row.categoryId, category)) return false;
      return !needle || row.title.toLowerCase().includes(needle);
    });
  }, [rows, q, status, category, categories]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Mẹo hay & xử lý lỗi"
        description={
          rows.length > 0
            ? `${rows.length} bài viết · ${counts.published} đã đăng · ${counts.draft} nháp`
            : "Đăng quy định, chính sách và kiến thức cho thành viên."
        }
        action={
          <>
            {categoryManager}
            <Button asChild>
              <Link href={"/admin/articles/new" as Route}>
                <Plus aria-hidden />
                Thêm bài viết
              </Link>
            </Button>
          </>
        }
      />

      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={BookMarked} text="Chưa có bài viết nào. Thêm bài đầu tiên nhé." />
        </Card>
      ) : (
        <>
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
                placeholder="Tìm theo tiêu đề bài viết"
                aria-label="Tìm bài viết"
                className="rounded-full pl-11"
              />
            </div>
            <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((filter) => (
                <Chip key={filter.value} active={status === filter.value} onClick={() => setStatus(filter.value)}>
                  {filter.label}
                  <span className={status === filter.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>
                    {counts[filter.value]}
                  </span>
                </Chip>
              ))}
            </div>
            <div role="group" aria-label="Lọc theo danh mục" className="flex flex-wrap gap-2">
              {categoryOptions.map((filter) => (
                <Chip key={filter.value} active={category === filter.value} onClick={() => setCategory(filter.value)}>
                  {filter.label}
                  <span className={category === filter.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>
                    {filter.count}
                  </span>
                </Chip>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={BookMarked} text="Không có bài viết nào phù hợp." />
            </Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((row) => (
                <li key={row.id}>
                  <Link
                    href={`/admin/articles/${row.id}` as Route}
                    className="flex items-center gap-3 rounded-lg border border-line bg-card p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
                  >
                    <span className="flex aspect-[4/3] w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface">
                      {row.coverFileId ? (
                        // eslint-disable-next-line @next/next/no-img-element -- our own file route
                        <img
                          src={`/api/files/${row.coverFileId}`}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      ) : (
                        <FileText className="size-5 text-muted" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                        {row.isPinned ? <Pin className="size-3.5 shrink-0 text-warning-ink" aria-hidden /> : null}
                        {row.title}
                      </p>
                      <p className="truncate text-caption text-muted">
                        {categoryLabel(categories, row.categoryId)} · Cập nhật {formatDate(row.contentUpdatedAt)}
                      </p>
                    </div>
                    <Badge
                      variant={row.status === "published" ? "success" : row.status === "hidden" ? "warning" : "neutral"}
                    >
                      {ARTICLE_STATUS_LABEL[row.status]}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
