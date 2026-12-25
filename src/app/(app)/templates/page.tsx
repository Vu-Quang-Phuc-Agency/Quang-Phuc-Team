import type { Metadata } from "next";
import { TemplatesView } from "@/features/templates/components/templates-view";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Mẫu CapCut" };

export default async function TemplatesPage() {
  const user = await requirePermission("template:submit");
  return <TemplatesView userId={user.id} />;
}
