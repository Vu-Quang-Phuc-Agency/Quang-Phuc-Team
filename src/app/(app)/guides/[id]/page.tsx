import type { Metadata } from "next";
import { Prefetched } from "@/components/providers/prefetched";
import { GuideDetail } from "@/features/guides/components/guide-detail";
import { getPublishedGuide } from "@/features/guides/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Hướng dẫn Edit" };

export default async function GuidePage({ params }: PageProps<"/guides/[id]">) {
  const [{ id }] = await Promise.all([params, requireUser()]);
  return (
    <Prefetched queries={[{ queryKey: ["guide", id], queryFn: () => getPublishedGuide(id) }]}>
      <GuideDetail id={id} />
    </Prefetched>
  );
}
