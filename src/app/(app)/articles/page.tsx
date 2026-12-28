import type { Metadata } from "next";
import { ArticleLibrary } from "@/features/articles/components/article-library";

export const metadata: Metadata = { title: "Tư liệu quý" };

export default async function ArticleLibraryPage({ searchParams }: PageProps<"/articles">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  return <ArticleLibrary key={q} initialQuery={q} />;
}
