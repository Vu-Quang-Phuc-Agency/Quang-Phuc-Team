import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { ArticleLibrary } from "@/features/articles/components/article-library";
import { listPublishedArticles } from "@/features/articles/service";
import { categoryQueryKey } from "@/lib/categories";
import { listCategories } from "@/lib/categories-server";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tư liệu quý" };

export default async function ArticleLibraryPage({ searchParams }: PageProps<"/articles">) {
  const [params] = await Promise.all([searchParams, requireUser()]);
  const q = typeof params.q === "string" ? params.q : "";
  return (
    <Prefetched
      queries={[
        { queryKey: ["articles", q], queryFn: () => listPublishedArticles({ q: q || undefined }) },
        { queryKey: categoryQueryKey("article"), queryFn: () => listCategories("article") },
      ]}
    >
      <ArticleLibrary key={q} initialQuery={q} />
    </Prefetched>
  );
}
