import type { Metadata } from "next";
import { MaterialLibrary } from "@/features/materials/components/material-library";
import { categoryFilterFromParam } from "@/features/materials/schemas";

export const metadata: Metadata = { title: "Kho tư liệu" };

export default async function MaterialLibraryPage({ searchParams }: PageProps<"/materials">) {
  const { loai } = await searchParams;
  return <MaterialLibrary initialCategory={categoryFilterFromParam(typeof loai === "string" ? loai : null)} />;
}
