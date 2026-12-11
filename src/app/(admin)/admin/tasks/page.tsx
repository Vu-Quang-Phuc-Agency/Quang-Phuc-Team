import type { Metadata } from "next";
import { TaskBoard } from "@/features/tasks/components/task-board";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Giao việc" };

export default async function TaskAdminPage() {
  await requirePermission("task:manage");
  return <TaskBoard />;
}
