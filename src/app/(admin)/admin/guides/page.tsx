import type { Metadata } from "next";
import { CategoryManager } from "@/features/categories/components/category-manager";
import { AdminGuideList } from "@/features/guides/components/admin-guide-list";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Hướng dẫn Edit" };

export default async function AdminGuidesPage() {
  await requirePermission("guide:write");
  return <AdminGuideList categoryManager={<CategoryManager scope="guide" />} />;
}
