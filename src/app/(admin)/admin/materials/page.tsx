import type { Metadata } from "next";
import { CategoryManager } from "@/features/categories/components/category-manager";
import { AdminMaterialList } from "@/features/materials/components/admin-material-list";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Kho tư liệu" };

export default async function AdminMaterialsPage() {
  await requirePermission("material:write");
  return <AdminMaterialList categoryManager={<CategoryManager scope="material" />} />;
}
