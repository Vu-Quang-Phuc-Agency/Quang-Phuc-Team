import type { Metadata } from "next";
import { AdminFormSettings } from "@/features/forms/components/admin-form-settings";
import { getThongtinFormSettings } from "@/lib/form-settings";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Biểu mẫu /thongtin" };

export default async function AdminFormsPage() {
  await requirePermission("form:manage");
  const settings = await getThongtinFormSettings();
  return <AdminFormSettings initial={settings} />;
}
