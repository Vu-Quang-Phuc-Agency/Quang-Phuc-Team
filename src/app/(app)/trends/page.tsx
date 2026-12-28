import type { Metadata } from "next";
import { TrendFeed } from "@/features/trends/components/trend-feed";

export const metadata: Metadata = { title: "Trend" };

export default async function TrendPage({ searchParams }: PageProps<"/trends">) {
  const { type } = await searchParams;
  const initialTab = type === "sound" || type === "hashtag" || type === "saved" ? type : "capcut_edit";
  return <TrendFeed initialTab={initialTab} />;
}
