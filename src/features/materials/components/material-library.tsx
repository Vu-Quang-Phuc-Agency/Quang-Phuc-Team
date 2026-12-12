"use client";
import { useQuery } from "@tanstack/react-query";
import { Image as ImageIcon, Images, Pin, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { listMaterialsAction } from "../actions";

export function MaterialLibrary({ initialQuery = "" }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const debouncedQ = useDebouncedValue(q.trim(), 250);
  const query = useQuery({
    queryKey: ["materials", debouncedQ],
    queryFn: async () => unwrap(await listMaterialsAction({ q: debouncedQ || undefined })),
  });
  const rows = useMemo(() => query.data ?? [], [query.data]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-h1 font-bold">Kho tư liệu</h1>
        <p className="mt-1 text-sm text-body">Ảnh sưu tầm giữ nguyên tỉ lệ gốc, sẵn sàng cho công việc sáng tạo.</p>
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
          placeholder="Tìm ảnh tư liệu..."
          aria-label="Tìm ảnh tư liệu"
          className="rounded-full pl-11"
        />
      </div>

      {query.isPending ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[9/16] w-full rounded-lg" />
          ))}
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
            icon={Images}
            text={debouncedQ ? `Không có ảnh nào khớp “${debouncedQ}”.` : "Kho tư liệu đang được cập nhật."}
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/materials/${row.id}` as Route}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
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
                    <Badge variant={row.fitMode === "fit" ? "brand" : "solid"}>
                      {row.fitMode === "fit" ? "Fit" : "Crop"}
                    </Badge>
                    <span className="text-caption text-muted">{formatRelative(row.updatedAt)}</span>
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
