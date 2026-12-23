import type { Metadata } from "next";
import { ArticleDetail } from "@/features/articles/components/article-detail";

export const metadata: Metadata = { title: "Mẹo hay & mẹo xử lý lỗi" };

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const { slug } = await params;
  return <ArticleDetail slug={slug} />;
}
