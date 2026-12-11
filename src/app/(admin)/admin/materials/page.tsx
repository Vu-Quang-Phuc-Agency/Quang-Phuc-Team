import type { Metadata } from "next";
import { AdminMaterialList } from "@/features/materials/components/admin-material-list";
import { requirePermission } from "@/lib/session";
import { getStringSetting, SETTING_KEYS } from "@/lib/settings";

export const metadata: Metadata = { title: "Kho tư liệu 9:16" };

export default async function AdminMaterialsPage() {
  await requirePermission("material:write");
  const pinterestBoardUrl = await getStringSetting(SETTING_KEYS.pinterestBoardUrl);
  return <AdminMaterialList pinterestBoardUrl={pinterestBoardUrl} />;
}
