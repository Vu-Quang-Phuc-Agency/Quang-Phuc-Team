import type { Metadata } from "next";
import { AdminArticleList } from "@/features/articles/components/admin-article-list";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Chính sách & Kiến thức" };

export default async function AdminArticlesPage() {
  await requirePermission("article:write");
  return <AdminArticleList />;
}
