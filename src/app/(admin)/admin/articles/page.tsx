import type { Metadata } from "next";
import { AdminArticleList } from "@/features/articles/components/admin-article-list";
import { CategoryManager } from "@/features/categories/components/category-manager";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Mẹo hay & xử lý lỗi" };

export default async function AdminArticlesPage() {
  await requirePermission("article:write");
  return <AdminArticleList categoryManager={<CategoryManager scope="article" />} />;
}
