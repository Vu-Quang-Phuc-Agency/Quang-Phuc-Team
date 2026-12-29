import type { Metadata } from "next";
import { AiStudio } from "@/features/ai-studio/components/ai-studio";
import type { AiStudioTab } from "@/features/ai-studio/types";

export const metadata: Metadata = { title: "Trợ lý AI" };

export default async function AiStudioPage({ searchParams }: PageProps<"/ai">) {
  const { tab } = await searchParams;
  const initialTab: AiStudioTab = tab === "image" ? "image" : "chat";
  return <AiStudio initialTab={initialTab} />;
}
