import "server-only";
import { AppError } from "@/lib/errors";

export type AiChatProviderName = "groq" | "gemini" | "openrouter";

export type AiChatTurn = {
  role: "user" | "assistant";
  content: string;
};

export type AiChatKeys = {
  groqApiKey: string;
  geminiApiKey: string;
  openrouterApiKey: string;
};

export type AiChatReply = {
  content: string;
  suggestedPrompt: string | null;
  provider: AiChatProviderName;
};

const REQUEST_TIMEOUT_MS = 30_000;
const GROQ_MODELS = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"] as const;
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"] as const;
const OPENROUTER_MODEL = "openrouter/free";

export const PROMPT_CHAT_SYSTEM_INSTRUCTION = [
  "Bạn là Trợ lý viết Prompt chuyên biệt cho team edit CapCut (Quang Phúc Team).",
  "Nhiệm vụ: giúp thành viên biến ý tưởng tiếng Việt ngắn gọn thành prompt chi tiết, rõ bố cục, ánh sáng, màu sắc, phong cách để tạo ảnh AI (FLUX / Gemini Image) hoặc video AI (CapCut AI / Seedance / Kling).",
  "Quy tắc trả lời:",
  "1. Giao tiếp ngắn gọn, thân thiện bằng tiếng Việt (tối đa 2-3 câu giải thích hoặc hỏi thêm nếu ý tưởng quá mơ hồ).",
  "2. Mỗi khi đưa ra prompt hoàn chỉnh để tạo ảnh/video, BẮT BUỘC đặt đúng 1 khối prompt tiếng Anh (trừ chữ muốn hiển thị trên ảnh thì giữ tiếng Việt trong ngoặc kép) vào block sau:",
  "```prompt",
  "<prompt hoàn chỉnh tại đây>",
  "```",
  "3. Nếu thành viên không nêu tỉ lệ, ưu tiên bố cục dọc 9:16 phù hợp ghép video CapCut/TikTok.",
  "4. Không bịa thông tin kỹ thuật thừa, tập trung trực tiếp vào hình ảnh có thể sinh ra đẹp ngay.",
].join("\n");

const PROMPT_FENCE_RE = /```prompt\s*\r?\n([\s\S]*?)```/i;

/** Extracts the ready-to-use prompt from a fenced ```prompt ... ``` block. Exported for tests & UI. */
export function extractSuggestedPrompt(markdown: string): string | null {
  const match = markdown.match(PROMPT_FENCE_RE);
  if (!match?.[1]) return null;
  const cleaned = match[1].trim();
  return cleaned.length >= 6 ? cleaned.slice(0, 2000) : null;
}

/** Removes the fenced ```prompt ... ``` block from chat prose when it is shown in a dedicated card. */
export function stripPromptBlock(markdown: string): string {
  return markdown
    .replace(PROMPT_FENCE_RE, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

type ProviderAttempt = { ok: true; text: string } | { ok: false; retryable: boolean; reason: string };

async function callOpenAiCompatible(input: {
  endpoint: string;
  apiKey: string;
  model: string;
  messages: AiChatTurn[];
  extraHeaders?: Record<string, string>;
}): Promise<ProviderAttempt> {
  let response: Response;
  try {
    response = await fetch(input.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
        ...input.extraHeaders,
      },
      body: JSON.stringify({
        model: input.model,
        temperature: 0.7,
        max_tokens: 900,
        messages: [
          { role: "system", content: PROMPT_CHAT_SYSTEM_INSTRUCTION },
          ...input.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, retryable: true, reason: "network" };
  }

  if (!response.ok) {
    const retryable = response.status === 429 || response.status === 402 || response.status >= 500;
    return { ok: false, retryable, reason: `HTTP ${response.status}` };
  }

  const json = (await response.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  } | null;
  const text = json?.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) return { ok: false, retryable: true, reason: "empty" };
  return { ok: true, text };
}

async function callGroq(apiKey: string, messages: AiChatTurn[]): Promise<ProviderAttempt> {
  let last: ProviderAttempt = { ok: false, retryable: true, reason: "no-model" };
  for (const model of GROQ_MODELS) {
    const result = await callOpenAiCompatible({
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey,
      model,
      messages,
    });
    if (result.ok) return result;
    last = result;
    if (!result.retryable) return result;
  }
  return last;
}

async function callGemini(apiKey: string, messages: AiChatTurn[]): Promise<ProviderAttempt> {
  let last: ProviderAttempt = { ok: false, retryable: true, reason: "no-model" };
  const input = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    content: m.content,
  }));

  for (const model of GEMINI_MODELS) {
    let response: Response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model,
          system_instruction: PROMPT_CHAT_SYSTEM_INSTRUCTION,
          input,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      last = { ok: false, retryable: true, reason: "network" };
      continue;
    }

    if (!response.ok) {
      const retryable = response.status === 429 || response.status === 404 || response.status >= 500;
      last = { ok: false, retryable, reason: `HTTP ${response.status}` };
      if (!retryable) return last;
      continue;
    }

    const json = (await response.json().catch(() => null)) as {
      output_text?: string;
      outputs?: Array<{ type?: string; text?: string }>;
    } | null;
    const outputText =
      json?.output_text?.trim() ||
      (json?.outputs ?? [])
        .filter((o) => o?.type === "text" && typeof o.text === "string")
        .map((o) => o.text!.trim())
        .filter(Boolean)
        .join("\n")
        .trim();

    if (outputText) return { ok: true, text: outputText };
    last = { ok: false, retryable: true, reason: "empty" };
  }
  return last;
}

async function callOpenRouter(apiKey: string, messages: AiChatTurn[]): Promise<ProviderAttempt> {
  return callOpenAiCompatible({
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    apiKey,
    model: OPENROUTER_MODEL,
    messages,
    extraHeaders: {
      "HTTP-Referer": "https://vuquangphuc.com",
      "X-Title": "Quang Phuc Team AI Studio",
    },
  });
}

/**
 * Generates a prompt-engineering reply using configured free-tier providers with automatic fallback:
 * Groq → Gemini → OpenRouter.
 */
export async function generatePromptChatReply(params: {
  messages: AiChatTurn[];
  keys: AiChatKeys;
}): Promise<AiChatReply> {
  const providers: Array<{ name: AiChatProviderName; run: () => Promise<ProviderAttempt> }> = [];
  if (params.keys.groqApiKey.trim()) {
    providers.push({ name: "groq", run: () => callGroq(params.keys.groqApiKey.trim(), params.messages) });
  }
  if (params.keys.geminiApiKey.trim()) {
    providers.push({ name: "gemini", run: () => callGemini(params.keys.geminiApiKey.trim(), params.messages) });
  }
  if (params.keys.openrouterApiKey.trim()) {
    providers.push({
      name: "openrouter",
      run: () => callOpenRouter(params.keys.openrouterApiKey.trim(), params.messages),
    });
  }

  if (providers.length === 0) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Chưa cấu hình API key cho Trợ lý Chat AI. Admin hãy thêm ít nhất 1 key (Groq, Gemini hoặc OpenRouter) trong Cài đặt.",
    );
  }

  for (const provider of providers) {
    const attempt = await provider.run();
    if (attempt.ok) {
      return {
        content: attempt.text,
        suggestedPrompt: extractSuggestedPrompt(attempt.text),
        provider: provider.name,
      };
    }
  }

  throw new AppError(
    "UPSTREAM_ERROR",
    "Tất cả nguồn Chat AI đang quá tải hoặc hết lượt miễn phí lúc này. Bạn hãy thử lại sau ít phút nhé.",
  );
}
