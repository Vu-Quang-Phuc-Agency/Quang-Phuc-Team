import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AiAspectRatio } from "@/db/schema";
import { AppError } from "@/lib/errors";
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

const REQUEST_TIMEOUT_MS = 60_000;
const MAX_GENERATED_BYTES = 20 * 1024 * 1024;
const GEMINI_IMAGE_MODELS = ["gemini-nano-banana-2.1", "gemini-3.1-flash-image"] as const;

/** Multiples of 8 tuned for Cloudflare FLUX.1 [schnell] speed and crisp 9:16 CapCut backgrounds. */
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

async function generateWithCloudflare(
  prompt: string,
  aspectRatio: AiAspectRatio,
  accountId: string,
  apiToken: string,
): Promise<GeneratedImageResult> {
  if (!accountId || !apiToken) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Chưa cấu hình Cloudflare Workers AI. Admin hãy nhập Account ID và API Token trong Cài đặt.",
    );
  }

  const { width, height } = FLUX_DIMENSIONS[aspectRatio];
  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, steps: 4, width, height }),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
  } catch {
    throw new AppError("UPSTREAM_ERROR", "Không kết nối được Cloudflare Workers AI. Hãy thử lại sau.");
  }

  if (response.status === 429) {
    throw new AppError(
      "RATE_LIMITED",
      "Cloudflare AI đã hết hạn mức miễn phí hôm nay (tự reset lúc 07:00 sáng). Hãy thử lại sau.",
    );
  }
  if (!response.ok) {
    throw new AppError(
      "UPSTREAM_ERROR",
      "Cloudflare Workers AI trả lỗi. Admin hãy kiểm tra lại Account ID và API Token.",
    );
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.startsWith("image/")) {
    const raw = new Uint8Array(await response.arrayBuffer());
    return { ...validateImageBytes(raw), provider: "cloudflare" };
  }

  const json = (await response.json().catch(() => null)) as {
    success?: boolean;
    result?: { image?: string };
  } | null;
  const base64 = json?.result?.image?.trim();
  if (!base64) {
    throw new AppError("UPSTREAM_ERROR", "Cloudflare Workers AI không trả về dữ liệu ảnh.");
  }
  const bytes = new Uint8Array(Buffer.from(base64, "base64"));
  return { ...validateImageBytes(bytes), provider: "cloudflare" };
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
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model,
          input: inputParts,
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
    if (!response.ok) continue;

    const json = (await response.json().catch(() => null)) as {
      output_image?: { data?: string };
      outputs?: Array<{ type?: string; data?: string }>;
    } | null;
    const base64 =
      json?.output_image?.data?.trim() ||
      (json?.outputs ?? []).find((o) => o?.type === "image" && typeof o.data === "string")?.data?.trim();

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
    params.aspectRatio,
    params.config.cfAccountId.trim(),
    params.config.cfApiToken.trim(),
  );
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
