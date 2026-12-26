"use client";
import { useQuery } from "@tanstack/react-query";
import { categoryQueryKey, type CategoryOption } from "@/lib/categories";
import { unwrap } from "@/lib/result";
import { listArticleCategoriesAction } from "../actions";

const EMPTY: CategoryOption[] = [];

/** Article categories in admin order (shared cache with the "Danh mục" manager). */
export function useArticleCategories() {
  const query = useQuery({
    queryKey: categoryQueryKey("article"),
    queryFn: async () => unwrap(await listArticleCategoriesAction({})),
    staleTime: 60_000,
  });
  return query.data ?? EMPTY;
}
