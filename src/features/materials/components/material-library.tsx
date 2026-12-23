"use client";
import { useQuery } from "@tanstack/react-query";
import { Heart, Images, Pin } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { unwrap } from "@/lib/result";
import { listFavoriteMaterialsAction, listMaterialsAction } from "../actions";
import {
  MATERIAL_CATEGORY_LABEL,
  MATERIAL_CATEGORY_PARAM,
  type MaterialCategory,
  type MaterialCategoryFilter,
} from "../schemas";
import { FavoriteButton } from "./favorite-button";
import { MaterialSaveSheet, useLongPress, type SaveTarget } from "./material-save-sheet";

type Row = {
  id: string;
  category: MaterialCategory;
  processedFileId: string;
  isPinned: boolean;
  isFavorite: boolean;
};

function Tile({ row, onLongPress }: { row: Row; onLongPress: (target: SaveTarget) => void }) {
  const press = useLongPress(() => onLongPress({ id: row.id, fileId: row.processedFileId, favorite: row.isFavorite }));
  return (
    <li className="relative">
      <div
        {...press.handlers}
        className="group relative block overflow-hidden rounded-lg border border-line bg-card shadow-card"
      >
        <Link
          href={`/materials/${row.id}` as Route}
          aria-label="Xem ảnh tư liệu"
          className="flex aspect-[9/16] w-full items-center justify-center overflow-hidden bg-surface focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- our own file route */}
          <img
            src={`/api/files/${row.processedFileId}`}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>
        {row.isPinned ? (
          <span className="pointer-events-none absolute top-2 left-2 inline-flex size-7 items-center justify-center rounded-full bg-night/80 text-white">
            <Pin className="size-3.5" aria-hidden />
          </span>
        ) : null}
      </div>
      <FavoriteButton
        materialId={row.id}
        favorite={row.isFavorite}
        className="absolute top-2 right-2 size-9 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
      />
    </li>
  );
}

export function MaterialLibrary({
  favoritesOnly = false,
  initialCategory = "all",
}: {
  favoritesOnly?: boolean;
  initialCategory?: MaterialCategoryFilter;
}) {
  const [target, setTarget] = useState<SaveTarget | null>(null);
  const query = useQuery({
    queryKey: ["materials", favoritesOnly ? "favorites" : "all"],
    queryFn: async () =>
      unwrap(await (favoritesOnly ? listFavoriteMaterialsAction({}) : listMaterialsAction({}))) as Row[],
  });
  const allRows = useMemo(() => query.data ?? [], [query.data]);

  // The category is mirrored to the URL so a shared link or a reload keeps the same tab.
  const [category, setCategory] = useState<MaterialCategoryFilter>(initialCategory);
  const counts = useMemo(
    () => ({
      all: allRows.length,
      person: allRows.filter((row) => row.category === "person").length,
      scenery: allRows.filter((row) => row.category === "scenery").length,
    }),
    [allRows],
  );
  const rows = useMemo(
    () => (category === "all" ? allRows : allRows.filter((row) => row.category === category)),
    [allRows, category],
  );
  const categoryOptions = [
    { value: "all" as const, label: `Tất cả (${counts.all})` },
    { value: "person" as const, label: `${MATERIAL_CATEGORY_LABEL.person} (${counts.person})` },
    { value: "scenery" as const, label: `${MATERIAL_CATEGORY_LABEL.scenery} (${counts.scenery})` },
  ];

  function changeCategory(next: MaterialCategoryFilter) {
    setCategory(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("loai");
    else url.searchParams.set("loai", MATERIAL_CATEGORY_PARAM[next]);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-h1 font-bold">{favoritesOnly ? "Ảnh yêu thích" : "Kho tư liệu"}</h1>
        <p className="mt-1 text-sm text-body">
          {favoritesOnly
            ? "Những ảnh bạn đã thả tim."
            : "Ảnh sưu tầm, sẵn sàng cho công việc sáng tạo. Giữ nhấn ảnh trên điện thoại để lưu."}
        </p>
      </div>

      <SegmentedControl
        label="Loại ảnh"
        options={categoryOptions}
        value={category}
        onChange={changeCategory}
        className="w-full max-w-md"
      />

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
            icon={favoritesOnly ? Heart : Images}
            text={
              allRows.length > 0
                ? `Chưa có ${MATERIAL_CATEGORY_LABEL[category === "all" ? "person" : category].toLowerCase()} nào${favoritesOnly ? " trong mục yêu thích" : ""}.`
                : favoritesOnly
                  ? "Bạn chưa thả tim ảnh nào."
                  : "Kho tư liệu đang được cập nhật."
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10">
          {rows.map((row) => (
            <Tile key={row.id} row={row} onLongPress={setTarget} />
          ))}
        </ul>
      )}

      <MaterialSaveSheet target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
