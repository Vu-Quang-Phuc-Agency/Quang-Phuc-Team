import type { Metadata } from "next";
import { AdminReportList } from "@/features/reports/components/admin-report-list";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Báo lỗi nội dung" };

export default async function AdminReportsPage() {
  await requirePermission("report:manage");
  return <AdminReportList />;
}
