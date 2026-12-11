import type { Metadata } from "next";
import { AdminApplicationList } from "@/features/applications/components/admin-application-list";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Hồ sơ đăng ký" };

export default async function AdminApplicationsPage() {
  await requirePermission("application:manage");
  return <AdminApplicationList />;
}
