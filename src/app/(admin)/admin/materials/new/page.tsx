import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { MaterialUploader } from "@/features/materials/components/material-uploader";
import { requirePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Thêm tư liệu" };

export default async function NewMaterialPage() {
  await requirePermission("material:write");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Thêm ảnh tư liệu 9:16" />
      <MaterialUploader />
    </div>
  );
}
