import type { Metadata } from "next";
import { SystemOverview } from "@/features/system/components/system-overview";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Hệ thống & dữ liệu" };

export default async function AdminSystemPage() {
  await requirePermission("system:settings");
  return <SystemOverview />;
}
