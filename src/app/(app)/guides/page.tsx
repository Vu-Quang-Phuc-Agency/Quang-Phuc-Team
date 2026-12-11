import type { Metadata } from "next";
import { GuideLibrary } from "@/features/guides/components/guide-library";

export const metadata: Metadata = { title: "Hướng dẫn Edit" };

export default async function GuideLibraryPage({ searchParams }: PageProps<"/guides">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  return <GuideLibrary key={q} initialQuery={q} />;
}
