"use client";
import { useQuery } from "@tanstack/react-query";
import { categoryQueryKey, type CategoryOption } from "@/lib/categories";
import { unwrap } from "@/lib/result";
import { listTrendCategoriesAction } from "../actions";

const EMPTY: CategoryOption[] = [];

/** Trend categories in admin order (shared cache with the "Danh mục" manager). */
export function useTrendCategories() {
  const query = useQuery({
    queryKey: categoryQueryKey("trend"),
    queryFn: async () => unwrap(await listTrendCategoriesAction({})),
    staleTime: 60_000,
  });
  return query.data ?? EMPTY;
}
