import type { Metadata } from "next";
import { AdminFeedbackList } from "@/features/feedback/components/admin-feedback-list";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Góp ý" };

export default async function AdminFeedbackPage() {
  await requirePermission("feedback:manage");
  return <AdminFeedbackList />;
}
