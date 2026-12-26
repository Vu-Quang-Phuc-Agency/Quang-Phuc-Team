"use client";
import { useQuery } from "@tanstack/react-query";
import { categoryQueryKey, type CategoryOption } from "@/lib/categories";
import { unwrap } from "@/lib/result";
import { listGuideCategoriesAction } from "../actions";

const EMPTY: CategoryOption[] = [];

/** Guide categories in admin order (shared cache with the "Danh mục" manager). */
export function useGuideCategories() {
  const query = useQuery({
    queryKey: categoryQueryKey("guide"),
    queryFn: async () => unwrap(await listGuideCategoriesAction({})),
    staleTime: 60_000,
  });
  return query.data ?? EMPTY;
}
