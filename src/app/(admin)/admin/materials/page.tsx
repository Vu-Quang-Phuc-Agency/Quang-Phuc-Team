import type { Metadata } from "next";
import { CategoryManager } from "@/features/categories/components/category-manager";
import { AdminMaterialList } from "@/features/materials/components/admin-material-list";
import { requirePermission } from "@/lib/session";
import { getPinterestSources } from "@/lib/settings";

export const metadata: Metadata = { title: "Kho tư liệu" };

export default async function AdminMaterialsPage() {
  await requirePermission("material:write");
  const pinterestSources = await getPinterestSources();
  return (
    <AdminMaterialList pinterestSources={pinterestSources} categoryManager={<CategoryManager scope="material" />} />
  );
}
