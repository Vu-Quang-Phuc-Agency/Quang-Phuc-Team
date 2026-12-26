"use client";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Pin, Plus, Search } from "lucide-react";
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
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listAdminGuidesAction } from "../actions";
import { CONTENT_STATUS_LABEL } from "../schemas";
import { useGuideCategories } from "./use-guide-categories";

type StatusFilter = "all" | "published" | "draft" | "hidden";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "published", label: "Đã đăng" },
  { value: "draft", label: "Nháp" },
  { value: "hidden", label: "Đã ẩn" },
];

export function AdminGuideList({ categoryManager }: { categoryManager?: ReactNode }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const categories = useGuideCategories();
  const query = useQuery({
    queryKey: ["guides-admin"],
    queryFn: async () => unwrap(await listAdminGuidesAction({})),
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
        title="Hướng dẫn Edit"
        description={
          rows.length > 0
            ? `${rows.length} video · ${counts.published} đã đăng · ${counts.draft} nháp`
            : "Đăng video hướng dẫn cho thành viên."
        }
        action={
          <>
            {categoryManager}
            <Button asChild>
              <Link href={"/admin/guides/new" as Route}>
                <Plus aria-hidden />
                Thêm video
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
          <EmptyState icon={Clapperboard} text="Chưa có video nào. Thêm video đầu tiên nhé." />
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
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo tiêu đề video"
                aria-label="Tìm video hướng dẫn"
                className="rounded-full pl-11"
              />
            </div>
            <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((f) => (
                <Chip key={f.value} active={status === f.value} onClick={() => setStatus(f.value)}>
                  {f.label}
                  <span className={status === f.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>
                    {counts[f.value]}
                  </span>
                </Chip>
              ))}
            </div>
            <div role="group" aria-label="Lọc theo danh mục" className="flex flex-wrap gap-2">
              {categoryOptions.map((f) => (
                <Chip key={f.value} active={category === f.value} onClick={() => setCategory(f.value)}>
                  {f.label}
                  <span className={category === f.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>{f.count}</span>
                </Chip>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={Clapperboard} text="Không có video nào phù hợp." />
            </Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((row) => (
                <li key={row.id}>
                  <Link
                    href={`/admin/guides/${row.id}` as Route}
                    className="flex items-center gap-3 rounded-lg border border-line bg-card p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
                  >
                    <span className="flex aspect-video w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface">
                      {row.thumbnailFileId ? (
                        // eslint-disable-next-line @next/next/no-img-element -- our own file route
                        <img
                          src={`/api/files/${row.thumbnailFileId}`}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      ) : (
                        <Clapperboard className="size-5 text-muted" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                        {row.isPinned ? <Pin className="size-3.5 shrink-0 text-warning-ink" aria-hidden /> : null}
                        {row.title}
                      </p>
                      <p className="truncate text-caption text-muted">
                        {categoryLabel(categories, row.categoryId)} ·{" "}
                        {row.videoKind === "embed" ? "Link ngoài" : "Tải lên"} · Sửa {formatRelative(row.updatedAt)}
                      </p>
                    </div>
                    <Badge
                      variant={row.status === "published" ? "success" : row.status === "hidden" ? "warning" : "neutral"}
                    >
                      {CONTENT_STATUS_LABEL[row.status]}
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
