"use client";
import { useQuery } from "@tanstack/react-query";
import { Download, Image as ImageIcon, Images, Pin, Plus, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listAdminMaterialsAction } from "../actions";
import { MATERIAL_STATUS_LABEL } from "../schemas";
import { PinterestImportSheet } from "./pinterest-import-sheet";

type StatusFilter = "all" | "published" | "draft" | "hidden";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "published", label: "Đã đăng" },
  { value: "draft", label: "Nháp" },
  { value: "hidden", label: "Đã ẩn" },
];

export function AdminMaterialList({ pinterestBoardUrl = "" }: { pinterestBoardUrl?: string }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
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
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      return !needle || row.title.toLowerCase().includes(needle);
    });
  }, [rows, q, status]);

  function downloadAll() {
    if (filtered.length === 0) return;
    const link = document.createElement("a");
    link.href = `/api/materials/archive?ids=${encodeURIComponent(filtered.map((row) => row.id).join(","))}`;
    link.download = "";
    link.click();
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Kho tư liệu 9:16"
        description={
          rows.length > 0
            ? `${rows.length} ảnh · ${counts.published} đã đăng · ${counts.draft} nháp`
            : "Tải ảnh lên và chuẩn hoá về 1080×1920."
        }
        action={
          <div className="flex flex-wrap gap-2">
            <PinterestImportSheet configuredUrl={pinterestBoardUrl} />
            <Button variant="secondary" onClick={downloadAll} disabled={filtered.length === 0}>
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
                  <span className={status === filter.value ? "ml-1.5 text-white/75" : "ml-1.5 text-muted"}>
                    {counts[filter.value]}
                  </span>
                </Chip>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={Images} text="Không có ảnh nào phù hợp." />
            </Card>
          ) : (
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {filtered.map((row) => (
                <li key={row.id} className="relative">
                  {row.processedFileId ? (
                    <a
                      href={`/api/files/${row.processedFileId}?download=1`}
                      download
                      aria-label={`Tải ảnh ${row.title}`}
                      title="Tải ảnh 9:16"
                      className="absolute top-2 right-2 z-10 inline-flex size-9 items-center justify-center rounded-full bg-night/80 text-white shadow-soft backdrop-blur-sm transition-colors hover:bg-night focus-visible:ring-4 focus-visible:ring-brand/40 focus-visible:outline-none"
                    >
                      <Download className="size-4" aria-hidden />
                    </a>
                  ) : null}
                  <Link
                    href={`/admin/materials/${row.id}` as Route}
                    className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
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
                    </span>
                    <span className="flex flex-1 flex-col gap-1 p-2.5">
                      <span className="line-clamp-2 text-sm font-semibold text-ink">{row.title}</span>
                      <span className="mt-auto flex items-center justify-between gap-1 pt-1">
                        <Badge
                          variant={
                            row.status === "published" ? "success" : row.status === "hidden" ? "warning" : "neutral"
                          }
                        >
                          {MATERIAL_STATUS_LABEL[row.status]}
                        </Badge>
                        <span className="text-caption text-muted">{formatRelative(row.updatedAt)}</span>
                      </span>
                    </span>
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
