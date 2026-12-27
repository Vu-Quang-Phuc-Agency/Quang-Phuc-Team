"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Image as ImageIcon, Images, ListChecks, Pin, Plus, Search, Trash2, X } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import {
  categoryFilterOptions,
  categoryLabel,
  matchesCategory,
  UNCATEGORIZED_LABEL,
  type CategoryFilter,
} from "@/lib/categories";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { useSaveFile } from "@/lib/use-save-file";
import { cn } from "@/lib/utils";
import { deleteMaterialAction, listAdminMaterialsAction, setMaterialsCategoryAction } from "../actions";
import { MATERIAL_STATUS_LABEL } from "../schemas";
import { useMaterialCategories } from "./category-picker";
import { PinterestImportSheet } from "./pinterest-import-sheet";

type StatusFilter = "all" | "published" | "draft" | "hidden";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "published", label: "Đã đăng" },
  { value: "draft", label: "Nháp" },
  { value: "hidden", label: "Đã ẩn" },
];

export function AdminMaterialList({
  pinterestSources = [],
  categoryManager,
}: {
  pinterestSources?: string[];
  /** "Danh mục" button from features/categories, passed in by the page. */
  categoryManager?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const { save, savingHref, saving } = useSaveFile();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const { categories } = useMaterialCategories();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [moveTarget, setMoveTarget] = useState("");
  const [moving, setMoving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const query = useQuery({
    queryKey: ["materials-admin"],
    queryFn: async () => unwrap(await listAdminMaterialsAction({})),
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

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  async function moveSelected() {
    if (selected.size === 0) return;
    const next = moveTarget || null;
    const label = categoryLabel(categories, next);
    setMoving(true);
    const result = await setMaterialsCategoryAction({ ids: [...selected], categoryId: next });
    setMoving(false);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    toast.success(
      result.data.count > 0
        ? `Đã chuyển ${result.data.count} ảnh sang "${label}".`
        : `Các ảnh đã chọn đều thuộc "${label}".`,
    );
    stopSelecting();
    await queryClient.invalidateQueries({ queryKey: ["materials-admin"] });
  }

  const archiveHref = `/api/materials/archive?ids=${encodeURIComponent(filtered.map((row) => row.id).join(","))}`;

  function downloadAll() {
    if (filtered.length === 0) return;
    void save(archiveHref, "zip", "tu-lieu.zip");
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Kho tư liệu"
        description={
          rows.length > 0
            ? `${rows.length} ảnh · ${counts.published} đã đăng · ${counts.draft} nháp`
            : "Tải ảnh lên hoặc đồng bộ từ Pinterest."
        }
        action={
          <div className="flex flex-wrap gap-2">
            {categoryManager}
            <PinterestImportSheet sources={pinterestSources} />
            <Button
              variant="secondary"
              onClick={downloadAll}
              loading={savingHref === archiveHref}
              disabled={filtered.length === 0 || saving}
            >
              <Download aria-hidden />
              Tải tất cả
            </Button>
            <Button asChild>
              <Link href={"/admin/materials/new" as Route}>
                <Plus aria-hidden />
                Thêm ảnh
              </Link>
            </Button>
          </div>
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
          <EmptyState icon={Images} text="Chưa có ảnh nào. Thêm ảnh đầu tiên nhé." />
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
                placeholder="Tìm theo tên ảnh"
                aria-label="Tìm ảnh tư liệu"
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
            {selecting ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface/60 p-2">
                <span className="text-sm font-semibold text-ink">Đã chọn {selected.size}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(new Set(filtered.map((row) => row.id)))}
                >
                  Chọn tất cả đang lọc ({filtered.length})
                </Button>
                <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                  <Select
                    aria-label="Danh mục cần chuyển tới"
                    value={moveTarget}
                    onChange={(event) => setMoveTarget(event.target.value)}
                    className="h-9 w-auto min-w-40 text-sm"
                  >
                    <option value="">{UNCATEGORIZED_LABEL}</option>
                    {categories.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={selected.size === 0 || moving}
                    loading={moving}
                    onClick={() => void moveSelected()}
                  >
                    Chuyển danh mục
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={stopSelecting}>
                    <X aria-hidden />
                    Hủy
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" variant="secondary" size="sm" className="w-fit" onClick={() => setSelecting(true)}>
                <ListChecks aria-hidden />
                Chọn nhiều để đổi danh mục
              </Button>
            )}
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={Images} text="Không có ảnh nào phù hợp." />
            </Card>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12">
              {filtered.map((row) => (
                <li
                  key={row.id}
                  className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float"
                >
                  <Link
                    href={`/admin/materials/${row.id}` as Route}
                    className="flex flex-col focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <span className="relative flex aspect-[9/16] w-full items-center justify-center overflow-hidden bg-surface">
                      {row.processedFileId ? (
                        // eslint-disable-next-line @next/next/no-img-element -- our own file route
                        <img
                          src={`/api/files/${row.processedFileId}`}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="size-8 text-muted" aria-hidden />
                      )}
                      {row.isPinned ? (
                        <span className="absolute top-2 left-2 inline-flex size-7 items-center justify-center rounded-full bg-night/80 text-white">
                          <Pin className="size-3.5" aria-hidden />
                        </span>
                      ) : null}
                      <span className="absolute right-2 bottom-2 rounded-full bg-night/80 px-2 py-0.5 text-caption font-semibold text-white">
                        {categoryLabel(categories, row.categoryId)}
                      </span>
                    </span>
                    <span className="line-clamp-2 px-2.5 pt-2 text-sm font-semibold text-ink transition-colors group-hover:text-brand-ink">
                      {row.title}
                    </span>
                  </Link>
                  {selecting ? (
                    <button
                      type="button"
                      aria-pressed={selected.has(row.id)}
                      aria-label={`${selected.has(row.id) ? "Bỏ chọn" : "Chọn"} ảnh ${row.title}`}
                      onClick={() => toggleSelected(row.id)}
                      className={cn(
                        "absolute inset-0 z-10 flex items-start justify-end p-2 transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none focus-visible:ring-inset",
                        selected.has(row.id) ? "bg-brand/15 ring-2 ring-brand ring-inset" : "bg-transparent",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex size-7 items-center justify-center rounded-full border-2",
                          selected.has(row.id) ? "border-brand bg-brand text-night" : "border-white bg-night/60",
                        )}
                      >
                        {selected.has(row.id) ? <Check className="size-4" aria-hidden /> : null}
                      </span>
                    </button>
                  ) : null}

                  <div className="flex flex-1 flex-col gap-1.5 px-2.5 pt-1.5 pb-2.5">
                    <div className="flex items-center gap-1.5">
                      {row.processedFileId ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void save(`/api/files/${row.processedFileId}?download=1`, "image", "anh.jpg")}
                          aria-busy={savingHref === `/api/files/${row.processedFileId}?download=1` || undefined}
                          aria-label={`Tải ảnh ${row.title}`}
                          title="Tải ảnh"
                          className="inline-flex size-7 items-center justify-center rounded-full border border-line bg-card text-body transition-colors hover:border-brand/40 hover:text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
                        >
                          <Download
                            className={cn(
                              "size-3.5",
                              savingHref === `/api/files/${row.processedFileId}?download=1` && "animate-pulse",
                            )}
                            aria-hidden
                          />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Xóa ảnh ${row.title}`}
                        title="Xóa ảnh"
                        onClick={() => setPendingDelete({ id: row.id, title: row.title })}
                        className="inline-flex size-7 items-center justify-center rounded-full border border-line bg-card text-body transition-colors hover:border-danger/40 hover:text-danger-ink focus-visible:ring-4 focus-visible:ring-danger/25 focus-visible:outline-none"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <span className="mt-auto flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5 pt-0.5">
                      <Badge
                        variant={
                          row.status === "published" ? "success" : row.status === "hidden" ? "warning" : "neutral"
                        }
                      >
                        {MATERIAL_STATUS_LABEL[row.status]}
                      </Badge>
                      <span className="text-caption text-muted">{formatRelative(row.updatedAt)}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ConfirmSheet
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Xóa ảnh tư liệu?"
        description={pendingDelete ? `"${pendingDelete.title}" sẽ bị ẩn khỏi kho tư liệu.` : ""}
        confirmLabel="Xóa ảnh"
        danger
        onConfirm={async () => {
          if (!pendingDelete) return { ok: false, message: "Không tìm thấy ảnh cần xóa." };
          const result = await deleteMaterialAction({ id: pendingDelete.id });
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success("Đã xóa ảnh.");
          await queryClient.invalidateQueries({ queryKey: ["materials-admin"] });
          return { ok: true };
        }}
      />
    </div>
  );
}
