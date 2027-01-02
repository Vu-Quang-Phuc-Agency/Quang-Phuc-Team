import "server-only";
import { AppError } from "@/lib/errors";
import { GEMINI_INTERACTIONS_URL, geminiHeaders, interactionText } from "@/lib/gemini-interactions";

export type AiChatProviderName = "groq" | "gemini" | "openrouter";

export type AiChatImage = { base64: string; mimeType: string };

export type AiChatTurn = {
  role: "user" | "assistant";
  content: string;
  /** Sample pictures; only the newest member turn carries them. */
  images?: AiChatImage[];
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

const REQUEST_TIMEOUT_MS = 25_000;
/** After a wait this long the next provider is asked, so three stuck ones still end before Cloudflare gives up (100 s). */
const PROVIDER_PATIENCE_MS = 20_000;
const MAX_ANSWER_TOKENS = 1_500;
/** Free tiers count tokens per minute, so a long conversation only sends its newest part. */
const MAX_CONTEXT_CHARS = 9_000;

// Checked against each provider's documentation on 2027-01-02. First model first; the rest are fallbacks.
// Only qwen3.8 reads pictures on Groq (console.groq.com/docs/vision, 2027-01-02).
const GROQ_MODELS: ReadonlyArray<{ id: string; vision: boolean; options: Record<string, unknown> }> = [
  { id: "openai/gpt-oss-120b", vision: false, options: { reasoning_effort: "low", include_reasoning: false } },
  { id: "openai/gpt-oss-20b", vision: false, options: { reasoning_effort: "low", include_reasoning: false } },
  { id: "qwen/qwen3.8-27b", vision: true, options: { reasoning_effort: "none", reasoning_format: "hidden" } },
];
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"] as const;
const OPENROUTER_MODEL = "openrouter/free";

export const CHAT_PROVIDER_LABEL: Record<AiChatProviderName, string> = {
  groq: "Groq",
  gemini: "Gemini",
  openrouter: "OpenRouter",
};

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
  'Định dạng: chỉ dùng văn bản thuần, xuống dòng và gạch đầu dòng "- "; không dùng dấu * hay ** (màn hình không hiển thị in đậm).',
  "5. Khi thành viên gửi ảnh mẫu: tả ngắn bằng tiếng Việt (2-4 gạch đầu dòng: chủ thể, bố cục và góc máy, ánh sáng và màu, phong cách), rồi viết prompt tái tạo ảnh giống ảnh mẫu nhất có thể (giữ tỉ lệ khung của ảnh mẫu), áp dụng thêm lời dặn của thành viên nếu có. Không đoán danh tính người thật trong ảnh.",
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
/** The chat shows plain text, so bold marks and "*" bullets from the model are turned into plain words and "- ". */
export function plainChatText(markdown: string): string {
  return markdown
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/^(\s*)[*•]\s+/gm, "$1- ")
    .replace(/^#{1,6}\s+/gm, "");
}

export function stripPromptBlock(markdown: string): string {
  return markdown
    .replace(PROMPT_FENCE_RE, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Why a provider did not answer. Only "key" is the admin's to fix; the others pass or fall through. */
type FailReason = "key" | "quota" | "model" | "network" | "empty";
type ProviderAttempt = { ok: true; text: string } | { ok: false; reason: FailReason };

/** Gemini answers a wrong key with 400 instead of 401, so the body has to be read too. */
async function failReasonOf(response: Response): Promise<FailReason> {
  if (response.status === 401 || response.status === 403) return "key";
  if (response.status === 429 || response.status === 402 || response.status === 413) return "quota";
  if (response.status >= 500) return "network";
  const body = await response.text().catch(() => "");
  return /API_KEY_INVALID|API key not valid|API key expired/i.test(body) ? "key" : "model";
}

/** Some free models print their reasoning inside the answer. */
const withoutReasoning = (text: string) => text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

/** Keeps the newest turns within the character budget; the first kept turn is always the member's. */
export function trimContext(messages: AiChatTurn[], maxChars = MAX_CONTEXT_CHARS): AiChatTurn[] {
  const kept: AiChatTurn[] = [];
  let used = 0;
  for (const message of messages.toReversed()) {
    used += message.content.length;
    if (kept.length > 0 && used > maxChars) break;
    kept.unshift(message);
  }
  while (kept.length > 1 && kept[0]!.role === "assistant") kept.shift();
  return kept;
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Response | null> {
  try {
    return await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

async function callOpenAiCompatible(input: {
  endpoint: string;
  apiKey: string;
  model: string;
  messages: AiChatTurn[];
  options: Record<string, unknown>;
  systemInstruction?: string;
  temperature?: number;
}): Promise<ProviderAttempt> {
  const response = await post(
    input.endpoint,
    { Authorization: `Bearer ${input.apiKey}`, "Content-Type": "application/json" },
    {
      model: input.model,
      temperature: input.temperature ?? 0.7,
      ...input.options,
      messages: [
        { role: "system", content: input.systemInstruction ?? PROMPT_CHAT_SYSTEM_INSTRUCTION },
        ...input.messages.map((m) => ({
          role: m.role,
          content: m.images?.length
            ? [
                { type: "text", text: m.content },
                ...m.images.map((image) => ({
                  type: "image_url",
                  image_url: { url: `data:${image.mimeType};base64,${image.base64}` },
                })),
              ]
            : m.content,
        })),
      ],
    },
  );
  if (!response) return { ok: false, reason: "network" };
  if (!response.ok) return { ok: false, reason: await failReasonOf(response) };

  const json = (await response.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  } | null;
  const text = withoutReasoning(json?.choices?.[0]?.message?.content ?? "");
  return text ? { ok: true, text } : { ok: false, reason: "empty" };
}

/** Tries the models in order. A wrong key or a provider that hangs fails the same way on every model, so it stops. */
async function firstAnswer<T>(
  models: readonly T[],
  call: (model: T) => Promise<ProviderAttempt>,
): Promise<ProviderAttempt> {
  let last: ProviderAttempt = { ok: false, reason: "model" };
  const started = Date.now();
  for (const model of models) {
    last = await call(model);
    if (last.ok || last.reason === "key" || Date.now() - started > PROVIDER_PATIENCE_MS) return last;
  }
  return last;
}

const imageCount = (messages: AiChatTurn[]) => messages.reduce((sum, m) => sum + (m.images?.length ?? 0), 0);
const hasImage = (messages: AiChatTurn[]) => imageCount(messages) > 0;
/** Groq's picture-reading model takes at most 3 pictures per request (console.groq.com/docs/vision). */
export const GROQ_MAX_IMAGES = 3;

const callGroq = (
  apiKey: string,
  messages: AiChatTurn[],
  extra?: { systemInstruction?: string; maxTokens?: number; temperature?: number },
) =>
  firstAnswer(hasImage(messages) ? GROQ_MODELS.filter((model) => model.vision) : GROQ_MODELS, (model) =>
    callOpenAiCompatible({
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey,
      model: model.id,
      messages,
      systemInstruction: extra?.systemInstruction,
      temperature: extra?.temperature,
      options: { max_completion_tokens: extra?.maxTokens ?? MAX_ANSWER_TOKENS, ...model.options },
    }),
  );

const callGemini = (apiKey: string, messages: AiChatTurn[], extra?: { systemInstruction?: string }) =>
  firstAnswer(GEMINI_MODELS, async (model) => {
    const response = await post(GEMINI_INTERACTIONS_URL, geminiHeaders(apiKey), {
      model,
      system_instruction: extra?.systemInstruction ?? PROMPT_CHAT_SYSTEM_INSTRUCTION,
      input: messages.map((m) => ({
        type: m.role === "assistant" ? "model_output" : "user_input",
        content: [
          { type: "text", text: m.content },
          ...(m.images ?? []).map((image) => ({ type: "image", data: image.base64, mime_type: image.mimeType })),
        ],
      })),
      store: false,
    });
    if (!response) return { ok: false, reason: "network" };
    if (!response.ok) return { ok: false, reason: await failReasonOf(response) };
    const text = interactionText(await response.json().catch(() => null));
    return text ? { ok: true, text } : { ok: false, reason: "empty" };
  });

const callOpenRouter = (
  apiKey: string,
  messages: AiChatTurn[],
  extra?: { systemInstruction?: string; maxTokens?: number; temperature?: number },
) =>
  callOpenAiCompatible({
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    apiKey,
    model: OPENROUTER_MODEL,
    messages,
    systemInstruction: extra?.systemInstruction,
    temperature: extra?.temperature,
    options: { max_tokens: extra?.maxTokens ?? MAX_ANSWER_TOKENS },
  });

const CALLERS: Record<
  AiChatProviderName,
  (
    apiKey: string,
    messages: AiChatTurn[],
    extra?: { systemInstruction?: string; maxTokens?: number; temperature?: number },
  ) => Promise<ProviderAttempt>
> = {
  groq: callGroq,
  gemini: callGemini,
  openrouter: callOpenRouter,
};

const keyOf = (keys: AiChatKeys, name: AiChatProviderName) =>
  ({ groq: keys.groqApiKey, gemini: keys.geminiApiKey, openrouter: keys.openrouterApiKey })[name].trim();

const ORDER: readonly AiChatProviderName[] = ["groq", "gemini", "openrouter"];

/** Answers with the first free provider that works: Groq → Gemini → OpenRouter. */
export async function generatePromptChatReply(params: {
  messages: AiChatTurn[];
  keys: AiChatKeys;
}): Promise<AiChatReply> {
  const manyPictures = imageCount(params.messages) > GROQ_MAX_IMAGES;
  const configured = ORDER.filter((name) => keyOf(params.keys, name) && !(manyPictures && name === "groq"));
  if (manyPictures && configured.length === 0) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Gửi hơn ${GROQ_MAX_IMAGES} ảnh cần khóa Gemini hoặc OpenRouter. Hãy gửi tối đa ${GROQ_MAX_IMAGES} ảnh, hoặc nhờ admin thêm khóa Gemini trong Cài đặt.`,
    );
  }
  if (configured.length === 0) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Chưa cấu hình API key cho Trợ lý Chat AI. Admin hãy thêm ít nhất 1 key (Groq, Gemini hoặc OpenRouter) trong Cài đặt.",
    );
  }

  const messages = trimContext(params.messages);
  const failures: Array<{ name: AiChatProviderName; reason: FailReason }> = [];
  for (const name of configured) {
    const attempt = await CALLERS[name](keyOf(params.keys, name), messages);
    if (attempt.ok) {
      const content = plainChatText(attempt.text);
      return { content, suggestedPrompt: extractSuggestedPrompt(content), provider: name };
    }
    failures.push({ name, reason: attempt.reason });
  }

  console.warn("[ai-chat] no provider answered", failures.map((f) => `${f.name}:${f.reason}`).join(" "));
  if (failures.every((failure) => failure.reason === "key")) {
    throw new AppError(
      "UPSTREAM_ERROR",
      `Khóa ${failures.map((f) => CHAT_PROVIDER_LABEL[f.name]).join(", ")} không đúng hoặc đã hết hạn. Admin hãy dán lại khóa trong Cài đặt.`,
    );
  }
  throw new AppError(
    "UPSTREAM_ERROR",
    "Tất cả nguồn Chat AI đang quá tải hoặc hết lượt miễn phí lúc này. Bạn hãy thử lại sau ít phút nhé.",
  );
}

const CHECK_MESSAGE: Record<FailReason, string> = {
  key: "Khóa không đúng hoặc đã bị xóa. Hãy tạo khóa mới rồi dán lại.",
  quota: "Khóa đúng nhưng đang hết lượt miễn phí. Chờ một lát rồi kiểm tra lại.",
  model: "Khóa được nhận nhưng nguồn này từ chối yêu cầu. Nguồn khác vẫn dùng được, hãy báo người quản lý web.",
  network: "Không kết nối được tới nguồn này. Hãy thử lại sau ít phút.",
  empty: "Nguồn này không trả lời. Hãy thử lại sau ít phút.",
};

/** One tiny real question, so a green tick means members can chat right away. */
export async function checkChatProvider(name: AiChatProviderName, keys: AiChatKeys) {
  const key = keyOf(keys, name);
  if (!key) return { ok: false, message: "Chưa có khóa." };
  const attempt = await CALLERS[name](key, [{ role: "user", content: "Chào bạn, trả lời đúng một từ: Sẵn sàng" }]);
  return attempt.ok
    ? { ok: true, message: "Chạy tốt, thành viên chat được ngay." }
    : { ok: false, message: CHECK_MESSAGE[attempt.reason] };
}

/**
 * Lightweight single-turn free LLM helper (Groq → Gemini → OpenRouter) for internal background
 * tasks such as TikTok trend spam filtering and auto-categorization. Returns null on failure.
 */
export async function generateFreeTextCompletion(params: {
  systemInstruction: string;
  userPrompt: string;
  keys: AiChatKeys;
  maxTokens?: number;
  temperature?: number;
}): Promise<string | null> {
  const configured = ORDER.filter((name) => keyOf(params.keys, name));
  if (configured.length === 0) return null;

  const messages: AiChatTurn[] = [{ role: "user", content: params.userPrompt }];
  for (const name of configured) {
    const attempt = await CALLERS[name](keyOf(params.keys, name), messages, {
      systemInstruction: params.systemInstruction,
      maxTokens: params.maxTokens ?? 800,
      temperature: params.temperature ?? 0.1,
    });
    if (attempt.ok) return attempt.text;
  }
  return null;
}
