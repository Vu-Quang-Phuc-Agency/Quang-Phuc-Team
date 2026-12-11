import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { loadMaterialEditorInitial } from "@/features/materials/editor-data";
import { MaterialEditor } from "@/features/materials/components/material-editor";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa tư liệu" };

export default async function EditMaterialPage({ params }: PageProps<"/admin/materials/[id]">) {
  const { id } = await params;
  await requirePermission("material:write");
  let initial;
  try {
    initial = await loadMaterialEditorInitial(id);
  } catch {
    notFound();
  }
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Sửa ảnh tư liệu" />
      <MaterialEditor material={initial} />
    </div>
  );
}
