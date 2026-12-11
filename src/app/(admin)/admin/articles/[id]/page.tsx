import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { loadArticleEditorInitial } from "@/features/articles/editor-data";
import { ArticleEditor } from "@/features/articles/components/article-editor";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa bài viết" };

export default async function EditArticlePage({ params }: PageProps<"/admin/articles/[id]">) {
  const { id } = await params;
  await requirePermission("article:write");
  let initial;
  try {
    initial = await loadArticleEditorInitial(id);
  } catch {
    notFound();
  }
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Sửa bài viết" />
      <ArticleEditor initial={initial} />
    </div>
  );
}
