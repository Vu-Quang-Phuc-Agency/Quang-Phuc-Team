import type { Metadata } from "next";
import { MaterialLibrary } from "@/features/materials/components/material-library";
import { categoryFilterFromParam } from "@/features/materials/schemas";

export const metadata: Metadata = { title: "Ảnh yêu thích" };

export default async function FavoriteMaterialsPage({ searchParams }: PageProps<"/materials/yeu-thich">) {
  const { loai } = await searchParams;
  return (
    <MaterialLibrary favoritesOnly initialCategory={categoryFilterFromParam(typeof loai === "string" ? loai : null)} />
  );
}
