import "server-only";
import { generateFreeTextCompletion, type AiChatKeys } from "./ai-chat";

export type AiTrendCandidate = {
  title: string;
  author: string;
  soundName: string | null;
  type: "capcut_edit" | "sound";
  priority?: boolean;
};

export type AiTrendVerdict = {
  keep: boolean;
  categoryId: string | null;
  note: string;
};

const MAX_BATCH = 25;

const SYSTEM_INSTRUCTION = [
  "Bạn là bộ lọc dữ liệu tự động cho team làm mẫu CapCut & edit video TikTok tại Việt Nam.",
  "Nhiệm vụ: đọc danh sách các video/nhạc mới quét từ TikTok và trả về ĐÚNG 1 mảng JSON hợp lệ (không giải thích thêm, không markdown ngoài JSON).",
  'Mỗi phần tử trong mảng JSON có dạng: {"i": <số thứ tự>, "keep": <true|false>, "categoryId": <id danh mục hoặc null>, "note": <ghi chú tiếng Việt tối đa 80 ký tự>}.',
  "Quy tắc:",
  "1. keep = false CHỈ khi rõ ràng là rác không liên quan edit/mẫu CapCut/nhạc trend (ví dụ: bán hàng TikTok Shop, quảng cáo vay tiền, cờ bạc, tin tức thời sự khô khan). Nghi ngờ thì giữ keep = true.",
  "2. categoryId: chọn đúng id trong danh sách danh mục có sẵn nếu khớp rõ ràng; không khớp hoặc danh sách trống thì trả null.",
  '3. note: gợi ý cực ngắn cho editor biết trend này thuộc kiểu nào (ví dụ: "Nhạc giật beat ghép ảnh", "Mẫu chuyển cảnh slow-mo"), không lặp lại hashtag, tối đa 80 ký tự. Không rõ thì để chuỗi rỗng "".',
].join("\n");

/** Extracts and validates the LLM's JSON verdicts. Fail-open if JSON is invalid or drops too many items. */
export function parseTrendClassificationJson(
  rawText: string,
  itemCount: number,
  validCategoryIds: ReadonlySet<string>,
): Map<number, AiTrendVerdict> {
  const result = new Map<number, AiTrendVerdict>();
  if (itemCount <= 0) return result;

  const trimmed = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = trimmed.indexOf("[");
  const end = trimmed.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return result;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return result;
  }
  if (!Array.isArray(parsed)) return result;

  let dropped = 0;
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const idx = typeof record.i === "number" && Number.isInteger(record.i) ? record.i : -1;
    if (idx < 0 || idx >= itemCount) continue;
    const keep = record.keep !== false;
    if (!keep) dropped += 1;
    const rawCat = typeof record.categoryId === "string" ? record.categoryId.trim() : "";
    const categoryId = rawCat && validCategoryIds.has(rawCat) ? rawCat : null;
    const note = typeof record.note === "string" ? record.note.replace(/\s+/g, " ").trim().slice(0, 120) : "";
    result.set(idx, { keep, categoryId, note });
  }

  // Fail-open guard: if the model drops more than 70% of a meaningful batch, keep all items instead.
  if (itemCount >= 4 && dropped / itemCount > 0.7) {
    for (const [idx, verdict] of result.entries()) {
      result.set(idx, { ...verdict, keep: true });
    }
  }

  return result;
}

/**
 * Uses configured free AI chat providers (Groq → Gemini → OpenRouter) to drop non-edit spam and
 * auto-tag newly discovered trends. Gracefully returns an empty map when no AI key is set or AI fails.
 */
export async function classifyNewTrendsWithAi(
  items: readonly AiTrendCandidate[],
  categories: readonly { id: string; name: string }[],
  keys: AiChatKeys,
): Promise<Map<number, AiTrendVerdict>> {
  if (items.length === 0) return new Map();
  const hasKey = Boolean(keys.groqApiKey.trim() || keys.geminiApiKey.trim() || keys.openrouterApiKey.trim());
  if (!hasKey) return new Map();

  const batch = items.slice(0, MAX_BATCH);
  const categoryLines =
    categories.length > 0
      ? categories.map((c) => `- ${c.id}: ${c.name}`).join("\n")
      : "(Chưa có danh mục nào — trả categoryId: null)";

  const itemLines = batch
    .map((item, i) => {
      const typeLabel = item.type === "sound" ? "Nhạc" : "Video";
      const soundPart = item.soundName ? ` | nhạc: ${item.soundName.slice(0, 60)}` : "";
      return `${i}. [${typeLabel}] @${item.author}: ${item.title.slice(0, 140)}${soundPart}`;
    })
    .join("\n");

  const userPrompt = `Danh mục hiện có:\n${categoryLines}\n\nDanh sách trend mới:\n${itemLines}`;

  const rawText = await generateFreeTextCompletion({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt,
    keys,
    maxTokens: 1_000,
    temperature: 0.1,
  });
  if (!rawText) return new Map();

  const validCategoryIds = new Set(categories.map((c) => c.id));
  const verdicts = parseTrendClassificationJson(rawText, batch.length, validCategoryIds);

  // Watched priority creators are never dropped by AI spam filtering.
  for (let i = 0; i < batch.length; i += 1) {
    if (batch[i]?.priority) {
      const existing = verdicts.get(i);
      if (existing && !existing.keep) verdicts.set(i, { ...existing, keep: true });
    }
  }

  return verdicts;
}
