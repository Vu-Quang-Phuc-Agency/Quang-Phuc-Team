import type { Metadata } from "next";
import { MaterialDetail } from "@/features/materials/components/material-detail";

export const metadata: Metadata = { title: "Tư liệu 9:16" };

export default async function MaterialPage({ params }: PageProps<"/materials/[id]">) {
  const { id } = await params;
  return <MaterialDetail id={id} />;
}
