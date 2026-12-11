import type { Metadata } from "next";
import { GuideDetail } from "@/features/guides/components/guide-detail";

export const metadata: Metadata = { title: "Hướng dẫn Edit" };

export default async function GuidePage({ params }: PageProps<"/guides/[id]">) {
  const { id } = await params;
  return <GuideDetail id={id} />;
}
