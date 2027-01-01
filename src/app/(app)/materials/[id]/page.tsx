import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { MaterialDetail } from "@/features/materials/components/material-detail";
import { getPublishedMaterial } from "@/features/materials/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tư liệu" };

export default async function MaterialPage({ params }: PageProps<"/materials/[id]">) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  return (
    <Prefetched queries={[{ queryKey: ["material", id], queryFn: () => getPublishedMaterial(user, id) }]}>
      <MaterialDetail id={id} />
    </Prefetched>
  );
}
