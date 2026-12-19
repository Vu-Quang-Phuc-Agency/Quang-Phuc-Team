import type { Metadata } from "next";
import { MaterialLibrary } from "@/features/materials/components/material-library";

export const metadata: Metadata = { title: "Ảnh yêu thích" };

export default function FavoriteMaterialsPage() {
  return <MaterialLibrary favoritesOnly />;
}
