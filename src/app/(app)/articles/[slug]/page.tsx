import type { Metadata } from "next";
import { ArticleDetail } from "@/features/articles/components/article-detail";

export const metadata: Metadata = { title: "Chính sách & Kiến thức" };

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const { slug } = await params;
  return <ArticleDetail slug={slug} />;
}
