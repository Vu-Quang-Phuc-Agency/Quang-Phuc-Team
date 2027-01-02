import type { Metadata } from "next";
import { AiStudio } from "@/features/ai-studio/components/ai-studio";

export const metadata: Metadata = { title: "Trợ lý AI" };

export default function AiStudioPage() {
  return <AiStudio />;
}
