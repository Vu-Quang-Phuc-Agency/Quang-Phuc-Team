import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { SkillEditor } from "@/features/skills/components/skill-editor";
import { loadEditorInitial } from "@/features/skills/editor-data";
import { listLevels } from "@/features/learning/service";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa bài học" };

export default async function EditSkillPage({ params }: PageProps<"/admin/lessons/[id]">) {
  const { id } = await params;
  await requirePermission("skill:write");
  let initial;
  try {
    initial = await loadEditorInitial(id);
  } catch {
    notFound();
  }
  const levels = await listLevels();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Sửa bài học" />
      <SkillEditor initial={initial} levels={levels.map((l) => ({ id: l.id, number: l.number, name: l.name }))} />
    </div>
  );
}
