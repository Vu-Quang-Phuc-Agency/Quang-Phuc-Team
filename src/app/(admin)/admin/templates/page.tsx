import type { Metadata } from "next";
import { AdminTemplates } from "@/features/templates/components/admin-templates";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Mẫu CapCut" };

export default async function AdminTemplatesPage() {
  await requirePermission("template:manage");
  return <AdminTemplates />;
}
