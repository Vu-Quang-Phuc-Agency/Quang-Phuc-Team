import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { MaterialLibrary } from "@/features/materials/components/material-library";
import { categoryFilterFromParam } from "@/features/materials/schemas";
import { listPublishedMaterials } from "@/features/materials/service";
import { categoryQueryKey } from "@/lib/categories";
import { listCategories } from "@/lib/categories-server";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Kho tư liệu" };

export default async function MaterialLibraryPage({ searchParams }: PageProps<"/materials">) {
  const [{ loai }, user] = await Promise.all([searchParams, requireUser()]);
  return (
    <Prefetched
      queries={[
        { queryKey: ["materials", "all"], queryFn: () => listPublishedMaterials(user) },
        { queryKey: categoryQueryKey("material"), queryFn: () => listCategories("material") },
      ]}
    >
      <MaterialLibrary initialCategory={categoryFilterFromParam(typeof loai === "string" ? loai : null)} />
    </Prefetched>
  );
}
