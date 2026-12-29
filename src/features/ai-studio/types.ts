/** Client-safe types, labels, and prompt presets for AI Studio. No server imports here. */
export type AiStudioTab = "chat" | "image";
export type AiAspectRatioValue = "9:16" | "1:1" | "16:9";
export type AiImageProviderValue = "cloudflare" | "gemini";

export const AI_ASPECT_RATIOS: ReadonlyArray<{ value: AiAspectRatioValue; label: string; hint: string }> = [
  { value: "9:16", label: "9:16", hint: "Dọc CapCut" },
  { value: "1:1", label: "1:1", hint: "Vuông" },
  { value: "16:9", label: "16:9", hint: "Ngang" },
];

export const AI_PROVIDER_LABEL: Record<string, string> = {
  groq: "Groq",
  gemini: "Gemini",
  openrouter: "OpenRouter",
  cloudflare: "Cloudflare FLUX (0đ)",
};

export const AI_PROMPT_PRESETS: ReadonlyArray<{ label: string; prompt: string }> = [
  {
    label: "Ảnh nền 9:16 CapCut",
    prompt:
      "Viết giúp mình 1 prompt tạo ảnh nền dọc 9:16 cực đẹp để ghép mẫu CapCut, ánh sáng hoàng hôn điện ảnh, có khoảng trống ở giữa để đặt chữ.",
  },
  {
    label: "Chân dung aesthetic",
    prompt:
      "Viết giúp mình prompt tạo ảnh chân dung thiếu nữ Việt Nam phong cách film nhựa cổ điển, ánh nắng chiều nhẹ, màu ấm sang trọng, tỉ lệ 9:16.",
  },
  {
    label: "Prompt video AI",
    prompt:
      "Giúp mình viết 1 prompt tạo video AI (Seedance / CapCut AI) cảnh phố đêm Sài Gòn sau mưa, ánh đèn neon phản chiếu mặt đường, chuyển động camera chậm mượt.",
  },
  {
    label: "Biến ý tưởng Việt → Anh",
    prompt:
      "Mình có ý tưởng tiếng Việt, bạn hãy hỏi nhanh phong cách rồi chuyển thành prompt tiếng Anh chuẩn để mình tạo ảnh đẹp nhất nhé.",
  },
];

export type AiStudioStatus = {
  chatConfigured: boolean;
  imageConfigured: boolean;
  imageProvider: AiImageProviderValue;
  supportsReferenceImage: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number | null;
  retentionDays: number;
  isAdmin: boolean;
};

export type AiConversationItem = {
  id: string;
  title: string;
  updatedAt: Date;
};

export type AiMessageItem = {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedPrompt: string | null;
  provider: string | null;
  createdAt: Date;
};

export type AiGenerationItem = {
  id: string;
  prompt: string;
  aspectRatio: AiAspectRatioValue;
  provider: string;
  hasFile: boolean;
  createdAt: Date;
};

const PROMPT_FENCE_RE = /```prompt\s*\r?\n([\s\S]*?)```/i;

/** Strips the fenced prompt block from assistant prose when it is already shown in a dedicated card. */
export function stripPromptBlockClient(markdown: string): string {
  return markdown
    .replace(PROMPT_FENCE_RE, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
