import type { Metadata } from "next";
import { SkillLibrary } from "@/features/skills/components/skill-library";

export const metadata: Metadata = { title: "Học" };

export default async function LearnPage({ searchParams }: PageProps<"/learn">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  return <SkillLibrary key={q} initialQuery={q} />;
}
