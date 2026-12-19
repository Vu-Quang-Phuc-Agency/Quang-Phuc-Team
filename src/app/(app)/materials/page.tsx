import type { Metadata } from "next";
import { MaterialLibrary } from "@/features/materials/components/material-library";

export const metadata: Metadata = { title: "Kho tư liệu" };

export default function MaterialLibraryPage() {
  return <MaterialLibrary />;
}
