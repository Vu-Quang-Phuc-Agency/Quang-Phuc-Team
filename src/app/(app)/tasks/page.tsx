import type { Metadata } from "next";
import { MyTasks } from "@/features/tasks/components/my-tasks";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Việc của tôi" };

export default async function MyTasksPage() {
  await requirePermission("task:use");
  return <MyTasks />;
}
