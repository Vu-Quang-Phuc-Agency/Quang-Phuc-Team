"use client";
import { useQuery } from "@tanstack/react-query";
import { Heart, Images, Pin } from "lucide-react";
import type { Route } from "next";
import { memo, useCallback, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Chip, ChipRow } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { useIncrementalList } from "@/components/ui/incremental-list";
import { ListLink, PendingOverlay } from "@/components/ui/list-link";
import { Skeleton } from "@/components/ui/skeleton";
import { fileImageUrl } from "@/lib/image-url";
import { unwrap } from "@/lib/result";
import { listFavoriteMaterialsAction, listMaterialsAction } from "../actions";
import { categoryFilterOptions, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { useMaterialCategories } from "./category-picker";
import { DateTimeline } from "@/components/ui/date-timeline";
import { FavoriteButton } from "./favorite-button";
import { MaterialSaveSheet, useLongPress, type SaveTarget } from "./material-save-sheet";

type Row = {
  id: string;
  categoryId: string | null;
  processedFileId: string;
  isPinned: boolean;
  isFavorite: boolean;
  publishedAt: Date | null;
  savedAt?: Date;
};

/** Favorites group by the day they were hearted, the library by the day the image went live. */
const publishedAtOf = (row: Row) => row.publishedAt;
const savedAtOf = (row: Row) => row.savedAt ?? row.publishedAt;
const GRID =
  "grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2.5 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10";

const Tile = memo(function Tile({ row, onLongPress }: { row: Row; onLongPress: (target: SaveTarget) => void }) {
  const press = useLongPress(() => onLongPress({ id: row.id, fileId: row.processedFileId, favorite: row.isFavorite }));
  return (
    <li className="relative">
      <div
        {...press.handlers}
        className="group relative block overflow-hidden rounded-md border border-line bg-card sm:rounded-lg"
      >
        <ListLink
          href={`/materials/${row.id}` as Route}
          aria-label="Xem ảnh tư liệu"
          className="relative flex aspect-[9/16] w-full items-center justify-center overflow-hidden bg-surface focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- our own file route */}
          <img
            src={fileImageUrl(row.processedFileId, 480)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
          <PendingOverlay />
        </ListLink>
        {row.isPinned ? (
          <span className="pointer-events-none absolute top-2 left-2 inline-flex size-7 items-center justify-center rounded-full bg-night/80 text-white">
            <Pin className="size-3.5" aria-hidden />
          </span>
        ) : null}
      </div>
      <FavoriteButton
        materialId={row.id}
        favorite={row.isFavorite}
        className="absolute top-0.5 right-0.5 size-9 border-transparent bg-transparent text-white opacity-100 shadow-none sm:top-1.5 sm:right-1.5 sm:bg-night/45 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 [&_svg]:drop-shadow-md"
      />
    </li>
  );
});

export function MaterialLibrary({
  favoritesOnly = false,
  initialCategory = "all",
}: {
  favoritesOnly?: boolean;
  initialCategory?: CategoryFilter;
}) {
  const [target, setTarget] = useState<SaveTarget | null>(null);
  const query = useQuery({
    queryKey: ["materials", favoritesOnly ? "favorites" : "all"],
    queryFn: async () =>
      unwrap(await (favoritesOnly ? listFavoriteMaterialsAction({}) : listMaterialsAction({}))) as Row[],
  });
  const allRows = useMemo(() => query.data ?? [], [query.data]);

  // The category is mirrored to the URL so a shared link or a reload keeps the same tab.
  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const { categories } = useMaterialCategories();
  const categoryOptions = useMemo(
    () => categoryFilterOptions(categories, allRows, { hideEmpty: true }),
    [categories, allRows],
  );
  // A link to a category that was deleted or emptied falls back to "Tất cả".
  const activeCategory = categoryOptions.some((option) => option.value === category) ? category : "all";
  const rows = useMemo(
    () => allRows.filter((row) => matchesCategory(categories, row.categoryId, activeCategory)),
    [allRows, categories, activeCategory],
  );

  const openSheet = useCallback((next: SaveTarget) => setTarget(next), []);
  // Pinned photos come first, then newest to oldest, in steps (docs/02-design-system.md §6).
  const unpinned = useMemo(() => (favoritesOnly ? rows : rows.filter((row) => !row.isPinned)), [favoritesOnly, rows]);
  const ordered = useMemo(
    () => (favoritesOnly ? rows : [...rows.filter((row) => row.isPinned), ...unpinned]),
    [favoritesOnly, rows, unpinned],
  );
  const { visible, hasMore, sentinelRef } = useIncrementalList(
    ordered,
    `materials:${favoritesOnly ? "favorites" : "all"}:${activeCategory}`,
  );

  function changeCategory(next: CategoryFilter) {
    setCategory(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("loai");
    else url.searchParams.set("loai", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-h1 font-bold">{favoritesOnly ? "Ảnh yêu thích" : "Kho tư liệu"}</h1>
        <p className="mt-1 text-sm text-body">
          {favoritesOnly ? "Những ảnh bạn đã thả tim." : "Chạm để xem ảnh, nhấn giữ để lưu về máy."}
        </p>
      </div>

      {categoryOptions.length > 2 ? (
        <ChipRow label="Lọc theo danh mục">
          {categoryOptions.map((option) => (
            <Chip
              key={option.value}
              active={activeCategory === option.value}
              onClick={() => changeCategory(option.value)}
            >
              {option.label}
              <span className={activeCategory === option.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>
                {option.count}
              </span>
            </Chip>
          ))}
        </ChipRow>
      ) : null}

      {query.isPending ? (
        <div className={GRID}>
          {Array.from({ length: 12 }).map((_, index) => (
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
                ? `Danh mục này chưa có ảnh nào${favoritesOnly ? " trong mục yêu thích" : ""}.`
                : favoritesOnly
                  ? "Bạn chưa thả tim ảnh nào."
                  : "Kho tư liệu đang được cập nhật."
            }
          />
        </Card>
      ) : (
        <>
          <DateTimeline
            items={favoritesOnly ? visible : visible.filter((row) => !row.isPinned)}
            allItems={unpinned}
            pinned={favoritesOnly ? [] : visible.filter((row) => row.isPinned)}
            getDate={favoritesOnly ? savedAtOf : publishedAtOf}
            renderItems={(items) => (
              <ul className={GRID}>
                {items.map((row) => (
                  <Tile key={row.id} row={row} onLongPress={openSheet} />
                ))}
              </ul>
            )}
          />
          {hasMore ? <div ref={sentinelRef} aria-hidden className="h-px" /> : null}
        </>
      )}

      <MaterialSaveSheet target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
