import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { GuideLibrary } from "@/features/guides/components/guide-library";
import { listPublishedGuides } from "@/features/guides/service";
import { categoryQueryKey } from "@/lib/categories";
import { listCategories } from "@/lib/categories-server";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Hướng dẫn Edit" };

export default async function GuideLibraryPage({ searchParams }: PageProps<"/guides">) {
  const [params] = await Promise.all([searchParams, requireUser()]);
  const q = typeof params.q === "string" ? params.q : "";
  return (
    <Prefetched
      queries={[
        { queryKey: ["guides", q], queryFn: () => listPublishedGuides({ q: q || undefined }) },
        { queryKey: categoryQueryKey("guide"), queryFn: () => listCategories("guide") },
      ]}
    >
      <GuideLibrary key={q} initialQuery={q} />
    </Prefetched>
  );
}
