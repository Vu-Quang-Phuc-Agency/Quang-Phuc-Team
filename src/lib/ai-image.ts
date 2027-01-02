import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { AiAspectRatio } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { GEMINI_INTERACTIONS_URL, geminiHeaders, interactionImage } from "@/lib/gemini-interactions";
import type { AiImageProvider } from "@/lib/settings";
import { detectFile, storagePath } from "@/lib/storage";

export type AiImageConfig = {
  cfAccountId: string;
  cfApiToken: string;
  geminiApiKey: string;
};

export type ReferenceImageInput = {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
};

export type GeneratedImageResult = {
  bytes: Uint8Array;
  mime: string;
  ext: string;
  provider: AiImageProvider;
};

/** A picture takes two tries at most, and Cloudflare gives up on our own page after 100 s. */
const REQUEST_TIMEOUT_MS = 45_000;
const MAX_GENERATED_BYTES = 20 * 1024 * 1024;
const CF_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
/** Backup: takes only a prompt and always draws a square, so its picture is cropped to the asked shape. */
const CF_BACKUP_MODEL = "@cf/black-forest-labs/flux-1-schnell";
/** Cloudflare accepts reference pictures strictly smaller than 512 × 512. */
const CF_REFERENCE_MAX = 504;
const GEMINI_IMAGE_MODELS = ["gemini-nano-banana-2.1", "gemini-3.1-flash-image"] as const;

/** About one megapixel each: FLUX.2 [klein] bills by the megapixel, so this keeps ~90 free images a day. */
export const FLUX_DIMENSIONS: Record<AiAspectRatio, { width: number; height: number }> = {
  "9:16": { width: 768, height: 1344 },
  "1:1": { width: 1024, height: 1024 },
  "16:9": { width: 1344, height: 768 },
};

function validateImageBytes(bytes: Uint8Array): { bytes: Uint8Array; mime: string; ext: string } {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_GENERATED_BYTES) {
    throw new AppError("UPSTREAM_ERROR", "Ảnh trả về từ AI không hợp lệ hoặc quá lớn.");
  }
  const detected = detectFile(bytes);
  if (!detected || detected.kind !== "image") {
    throw new AppError("UPSTREAM_ERROR", "Dịch vụ AI không trả về định dạng ảnh hợp lệ.");
  }
  return { bytes, mime: detected.mime, ext: detected.ext };
}

type CfFailure = { kind: "key" | "account" | "quota" | "blocked" | "other" | "network"; detail: string };
type CfAttempt = { ok: true; bytes: Uint8Array } | ({ ok: false } & CfFailure);

/** Cloudflare explains errors in the body: { errors: [{ code, message }] }. */
async function cfFailure(response: Response): Promise<CfFailure> {
  const body = (await response.text().catch(() => "")).slice(0, 600);
  const detail = `HTTP ${response.status} ${body}`;
  if (response.status === 429 || /daily free allocation|neurons/i.test(body)) return { kind: "quota", detail };
  if (/nsfw|safety|flagged/i.test(body)) return { kind: "blocked", detail };
  if (response.status === 401 || response.status === 403) return { kind: "key", detail };
  if (/could not route|object identifier is invalid/i.test(body)) return { kind: "account", detail };
  return { kind: "other", detail };
}

const CF_ERROR: Record<
  CfFailure["kind"],
  { code: "RATE_LIMITED" | "VALIDATION_ERROR" | "UPSTREAM_ERROR"; message: string }
> = {
  key: {
    code: "UPSTREAM_ERROR",
    message: "Cloudflare không nhận API Token. Admin hãy tạo lại token có quyền Workers AI rồi dán vào Cài đặt.",
  },
  account: {
    code: "UPSTREAM_ERROR",
    message: "Account ID Cloudflare không đúng. Admin hãy chép lại Account ID trong trang Workers AI.",
  },
  quota: {
    code: "RATE_LIMITED",
    message: "Đã hết lượt tạo ảnh miễn phí của hôm nay. Lượt mới mở lại lúc 07:00 sáng.",
  },
  blocked: {
    code: "VALIDATION_ERROR",
    message: "Mô tả ảnh bị bộ lọc nội dung chặn. Hãy đổi cách mô tả rồi thử lại.",
  },
  other: { code: "UPSTREAM_ERROR", message: "Cloudflare chưa tạo được ảnh này. Hãy thử lại sau ít phút." },
  network: { code: "UPSTREAM_ERROR", message: "Không kết nối được máy chủ tạo ảnh. Hãy thử lại sau ít phút." },
};

async function runCloudflare(
  model: string,
  accountId: string,
  apiToken: string,
  body: { form: FormData } | { json: unknown },
): Promise<CfAttempt> {
  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
      {
        method: "POST",
        // fetch writes the multipart boundary itself, so no Content-Type is set for forms.
        headers: {
          Authorization: `Bearer ${apiToken}`,
          ...("json" in body ? { "Content-Type": "application/json" } : {}),
        },
        body: "json" in body ? JSON.stringify(body.json) : body.form,
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
  } catch {
    return { ok: false, kind: "network", detail: "no answer" };
  }
  if (!response.ok) return { ok: false, ...(await cfFailure(response)) };

  if ((response.headers.get("content-type") ?? "").toLowerCase().startsWith("image/")) {
    return { ok: true, bytes: new Uint8Array(await response.arrayBuffer()) };
  }
  const json = (await response.json().catch(() => null)) as { result?: { image?: string }; image?: string } | null;
  const base64 = (json?.result?.image ?? json?.image ?? "").replace(/^data:[^,]*,/, "").trim();
  return base64
    ? { ok: true, bytes: new Uint8Array(Buffer.from(base64, "base64")) }
    : { ok: false, kind: "other", detail: "no image in answer" };
}

async function generateWithCloudflare(
  prompt: string,
  size: { width: number; height: number },
  accountId: string,
  apiToken: string,
  referenceImage?: ReferenceImageInput,
): Promise<GeneratedImageResult> {
  if (!accountId || !apiToken) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Chưa cấu hình Cloudflare Workers AI. Admin hãy nhập Account ID và API Token trong Cài đặt.",
    );
  }

  const form = new FormData();
  form.set("prompt", prompt);
  form.set("width", String(size.width));
  form.set("height", String(size.height));
  if (referenceImage) {
    const small = await sharp(Buffer.from(referenceImage.base64, "base64"))
      .rotate()
      .resize({ width: CF_REFERENCE_MAX, height: CF_REFERENCE_MAX, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer()
      .catch(() => {
        throw new AppError("VALIDATION_ERROR", "Không đọc được ảnh mẫu. Hãy chọn ảnh JPG, PNG hoặc WebP khác.");
      });
    form.set("input_image_0", new Blob([new Uint8Array(small)], { type: "image/jpeg" }), "reference.jpg");
  }

  const main = await runCloudflare(CF_MODEL, accountId, apiToken, { form });
  if (main.ok) return { ...validateImageBytes(main.bytes), provider: "cloudflare" };
  console.warn("[ai-image] main model failed", main.kind, main.detail.slice(0, 200));

  // The backup cannot use a reference picture, and would fail the same way on a key or quota problem.
  if (!referenceImage && (main.kind === "other" || main.kind === "network")) {
    const backup = await runCloudflare(CF_BACKUP_MODEL, accountId, apiToken, { json: { prompt, steps: 4 } });
    if (backup.ok) {
      const square = validateImageBytes(backup.bytes);
      const cropped = await sharp(square.bytes)
        .resize({ width: size.width, height: size.height, fit: "cover", withoutEnlargement: false })
        .jpeg({ quality: 90 })
        .toBuffer();
      return { bytes: new Uint8Array(cropped), mime: "image/jpeg", ext: "jpg", provider: "cloudflare" };
    }
  }
  throw new AppError(CF_ERROR[main.kind].code, CF_ERROR[main.kind].message);
}

async function generateWithGemini(
  prompt: string,
  aspectRatio: AiAspectRatio,
  apiKey: string,
  referenceImage?: ReferenceImageInput,
): Promise<GeneratedImageResult> {
  if (!apiKey) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Chưa cấu hình Gemini API Key cho chế độ tạo ảnh nâng cấp. Admin hãy nhập trong Cài đặt.",
    );
  }

  const inputParts: Array<Record<string, string>> = [{ type: "text", text: prompt }];
  if (referenceImage) {
    inputParts.push({
      type: "image",
      data: referenceImage.base64,
      mime_type: referenceImage.mimeType,
    });
  }

  let sawRateLimit = false;
  for (const model of GEMINI_IMAGE_MODELS) {
    let response: Response;
    try {
      response = await fetch(GEMINI_INTERACTIONS_URL, {
        method: "POST",
        headers: geminiHeaders(apiKey),
        body: JSON.stringify({
          model,
          input: inputParts,
          store: false,
          response_format: {
            type: "image",
            aspect_ratio: aspectRatio,
            image_size: "1K",
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      continue;
    }

    if (response.status === 429) {
      sawRateLimit = true;
      continue;
    }
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      if (response.status === 401 || response.status === 403 || /API_KEY_INVALID|API key not valid/i.test(body)) {
        throw new AppError("UPSTREAM_ERROR", "Khóa Gemini không đúng. Admin hãy dán lại khóa trong Cài đặt.");
      }
      console.warn("[ai-image] gemini model failed", model, response.status, body.slice(0, 200));
      continue;
    }

    const base64 = interactionImage(await response.json().catch(() => null));
    if (base64) {
      const bytes = new Uint8Array(Buffer.from(base64, "base64"));
      return { ...validateImageBytes(bytes), provider: "gemini" };
    }
  }

  if (sawRateLimit) {
    throw new AppError("RATE_LIMITED", "Gemini Image đang hết hạn mức hoặc quá tải. Hãy thử lại sau ít phút.");
  }
  throw new AppError(
    "UPSTREAM_ERROR",
    "Gemini Image không tạo được ảnh lúc này (có thể prompt bị chặn an toàn hoặc key chưa bật quyền tạo ảnh).",
  );
}

/** Generates an AI image using the admin-selected provider (Cloudflare FLUX 0đ default, or Gemini Image upgrade). */
export async function generateAiImage(params: {
  prompt: string;
  aspectRatio: AiAspectRatio;
  provider: AiImageProvider;
  config: AiImageConfig;
  referenceImage?: ReferenceImageInput;
}): Promise<GeneratedImageResult> {
  if (params.provider === "gemini") {
    return generateWithGemini(
      params.prompt,
      params.aspectRatio,
      params.config.geminiApiKey.trim(),
      params.referenceImage,
    );
  }
  return generateWithCloudflare(
    params.prompt,
    FLUX_DIMENSIONS[params.aspectRatio],
    params.config.cfAccountId.trim(),
    params.config.cfApiToken.trim(),
    params.referenceImage,
  );
}

/** Draws one small picture for free, so a green tick means members can create images right away. */
type TokenStatus = "active" | "invalid" | "unknown";

/** Asks Cloudflare whether the token itself is alive, without needing any permission. */
async function cloudflareTokenStatus(accountId: string, apiToken: string): Promise<TokenStatus> {
  const url = apiToken.startsWith("cfat_")
    ? `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/tokens/verify`
    : "https://api.cloudflare.com/client/v4/user/tokens/verify";
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json().catch(() => null)) as {
      success?: boolean;
      result?: { status?: string };
    } | null;
    if (body?.success && body.result?.status === "active") return "active";
    if (body?.result?.status || response.status === 400 || response.status === 401 || response.status === 403) {
      return "invalid";
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

const TOKEN_MESSAGES: Record<Exclude<TokenStatus, "unknown">, string> = {
  invalid:
    "Token sai, đã hết hạn hoặc đã bị xóa. Hãy tạo token mới (Workers AI → Use REST API → Create a Workers AI API Token), chép đủ cả dãy rồi dán lại.",
  active:
    "Token còn dùng được nhưng không có quyền Workers AI của tài khoản có Account ID này: token thiếu quyền Workers AI, hoặc token và Account ID thuộc hai tài khoản Cloudflare khác nhau. Hãy tạo token mới ngay trong trang Workers AI của đúng tài khoản đã chép Account ID.",
};

export async function checkCloudflareImage(config: AiImageConfig): Promise<{ ok: boolean; message: string }> {
  const accountId = config.cfAccountId.trim();
  const apiToken = config.cfApiToken.trim();
  if (!accountId || !apiToken) {
    return { ok: false, message: "Chưa đủ Account ID và API Token." };
  }
  try {
    await generateWithCloudflare(
      "a small blue paper boat on calm water, soft daylight",
      { width: 512, height: 512 },
      accountId,
      apiToken,
    );
    return { ok: true, message: "Chạy tốt, đã vẽ thử được 1 ảnh." };
  } catch (error) {
    if (!(error instanceof AppError)) return { ok: false, message: "Không kiểm tra được. Hãy thử lại." };
    // A refused token has two very different fixes, so find out which one it is.
    if (error.message === CF_ERROR.key.message) {
      const status = await cloudflareTokenStatus(accountId, apiToken);
      if (status !== "unknown") return { ok: false, message: TOKEN_MESSAGES[status] };
    }
    return { ok: false, message: error.message };
  }
}

/**
 * Saves an AI-generated image to VPS disk (`storage/ai-images/<yyyy>/<mm>/<uuid>.<ext>`),
 * intentionally bypassing Neon `file_blobs` so high-volume generations never exhaust the 512 MB DB limit.
 */
export async function saveAiImageToDisk(image: { bytes: Uint8Array; ext: string }): Promise<string> {
  const now = new Date();
  const storageKey = path.posix.join(
    "ai-images",
    String(now.getUTCFullYear()),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    `${randomUUID()}.${image.ext}`,
  );
  const fullPath = storagePath(storageKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, image.bytes);
  return storageKey;
}
