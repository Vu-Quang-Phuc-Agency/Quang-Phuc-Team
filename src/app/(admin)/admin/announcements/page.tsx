import type { Metadata } from "next";
import { AnnouncementComposer } from "@/features/announcements/components/announcement-composer";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Thông báo cho team" };

export default async function AdminAnnouncementsPage() {
  await requirePermission("notification:send");
  return <AnnouncementComposer />;
}
