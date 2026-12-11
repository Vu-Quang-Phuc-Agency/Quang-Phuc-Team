import type { Metadata } from "next";
import { MaterialLibrary } from "@/features/materials/components/material-library";

export const metadata: Metadata = { title: "Kho tư liệu 9:16" };

export default async function MaterialLibraryPage({ searchParams }: PageProps<"/materials">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  return <MaterialLibrary key={q} initialQuery={q} />;
}
