import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { MaterialLibrary } from "@/features/materials/components/material-library";
import { categoryFilterFromParam } from "@/features/materials/schemas";
import { listFavoriteMaterials } from "@/features/materials/service";
import { categoryQueryKey } from "@/lib/categories";
import { listCategories } from "@/lib/categories-server";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Ảnh yêu thích" };

export default async function FavoriteMaterialsPage({ searchParams }: PageProps<"/materials/yeu-thich">) {
  const [{ loai }, user] = await Promise.all([searchParams, requireUser()]);
  return (
    <Prefetched
      queries={[
        { queryKey: ["materials", "favorites"], queryFn: () => listFavoriteMaterials(user) },
        { queryKey: categoryQueryKey("material"), queryFn: () => listCategories("material") },
      ]}
    >
      <MaterialLibrary
        favoritesOnly
        initialCategory={categoryFilterFromParam(typeof loai === "string" ? loai : null)}
      />
    </Prefetched>
  );
}
