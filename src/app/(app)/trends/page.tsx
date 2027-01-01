import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { TrendFeed } from "@/features/trends/components/trend-feed";
import { listFeed } from "@/features/trends/service";
import { categoryQueryKey } from "@/lib/categories";
import { listCategories } from "@/lib/categories-server";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Trend" };

export default async function TrendPage({ searchParams }: PageProps<"/trends">) {
  const [{ type }, user] = await Promise.all([searchParams, requireUser()]);
  const initialTab = type === "sound" || type === "saved" ? type : "capcut_edit";
  return (
    <Prefetched
      queries={[
        {
          queryKey: ["trends", initialTab, "all"],
          queryFn: () => listFeed({ type: initialTab, range: "all" }, user.id),
        },
        { queryKey: categoryQueryKey("trend"), queryFn: () => listCategories("trend") },
      ]}
    >
      <TrendFeed initialTab={initialTab} />
    </Prefetched>
  );
}
