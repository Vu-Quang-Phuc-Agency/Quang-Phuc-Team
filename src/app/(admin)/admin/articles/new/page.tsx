import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ArticleEditor } from "@/features/articles/components/article-editor";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Tạo bài viết" };

export default async function NewArticlePage() {
  await requirePermission("article:write");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Tạo bài viết" />
      <ArticleEditor />
    </div>
  );
}
