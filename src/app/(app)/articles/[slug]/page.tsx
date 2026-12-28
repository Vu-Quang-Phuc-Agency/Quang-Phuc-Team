import type { Metadata } from "next";
import { ArticleDetail } from "@/features/articles/components/article-detail";

export const metadata: Metadata = { title: "Tư liệu quý" };

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const { slug } = await params;
  return <ArticleDetail slug={slug} />;
}
