import "server-only";

/** Shared pieces of the Gemini Interactions API (docs/04-architecture.md §3.9). */
export const GEMINI_INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";

export const geminiHeaders = (apiKey: string) => ({
  "x-goog-api-key": apiKey,
  "Content-Type": "application/json",
  "Api-Revision": "2026-05-20",
});

type Part = { type?: string; text?: string; data?: string };
type Interaction = {
  steps?: Array<{ type?: string; content?: Part[] }>;
  /** Older revisions answered with a flat list. */
  outputs?: Part[];
};

/** Everything the model produced, thoughts excluded. */
function outputParts(json: unknown): Part[] {
  const body = (json ?? {}) as Interaction;
  const fromSteps = (body.steps ?? [])
    .filter((step) => step?.type === "model_output")
    .flatMap((step) => step.content ?? []);
  return [...fromSteps, ...(body.outputs ?? [])].filter(Boolean);
}

export function interactionText(json: unknown): string {
  return outputParts(json)
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text!.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

export function interactionImage(json: unknown): string | null {
  return outputParts(json).find((part) => part.type === "image" && typeof part.data === "string")?.data ?? null;
}
