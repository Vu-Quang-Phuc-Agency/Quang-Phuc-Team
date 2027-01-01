import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { ArticleDetail } from "@/features/articles/components/article-detail";
import { getPublishedArticleBySlug } from "@/features/articles/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tư liệu quý" };

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const [{ slug }] = await Promise.all([params, requireUser()]);
  return (
    <Prefetched queries={[{ queryKey: ["article", slug], queryFn: () => getPublishedArticleBySlug(slug) }]}>
      <ArticleDetail slug={slug} />
    </Prefetched>
  );
}
