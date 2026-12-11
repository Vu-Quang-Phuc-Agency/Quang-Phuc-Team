import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { loadGuideEditorInitial } from "@/features/guides/editor-data";
import { GuideEditor } from "@/features/guides/components/guide-editor";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa hướng dẫn" };

export default async function EditGuidePage({ params }: PageProps<"/admin/guides/[id]">) {
  const { id } = await params;
  await requirePermission("guide:write");
  let initial;
  try {
    initial = await loadGuideEditorInitial(id);
  } catch {
    notFound();
  }
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Sửa video hướng dẫn" />
      <GuideEditor initial={initial} />
    </div>
  );
}
