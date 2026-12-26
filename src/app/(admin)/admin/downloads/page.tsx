import type { Metadata } from "next";
import { DownloadLog } from "@/features/downloader/components/download-log";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Nhật ký tải" };

export default async function DownloadLogPage() {
  const user = await requirePermission("download:view_all");
  return <DownloadLog canManage={can(user, "download:manage")} />;
}
