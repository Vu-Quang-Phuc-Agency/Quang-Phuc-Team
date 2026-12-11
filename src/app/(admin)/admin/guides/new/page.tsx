import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { GuideEditor } from "@/features/guides/components/guide-editor";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Tạo hướng dẫn" };

export default async function NewGuidePage() {
  await requirePermission("guide:write");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Tạo video hướng dẫn" />
      <GuideEditor />
    </div>
  );
}
