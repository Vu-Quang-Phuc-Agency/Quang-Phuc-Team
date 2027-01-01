"use client";
import { UPLOAD_PART_BYTES } from "@/lib/upload-limits";

export type UploadedFile = { id: string; kind: "image" | "video" | "document"; originalName: string };
type Reply<T> = { ok: true; data: T } | { ok: false; error: { message?: string; code: string } };

const FAILED = "Tải lên thất bại. Hãy kiểm tra mạng rồi thử lại.";
const PART_ATTEMPTS = 3;

async function readReply<T>(response: Response): Promise<T> {
  const json = (await response.json().catch(() => null)) as Reply<T> | null;
  if (!json) throw new Error(FAILED);
  if (!json.ok) throw new Error(json.error.message ?? FAILED);
  return json.data;
}

async function sendPart(uploadId: string, index: number, part: Blob): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(`/api/upload/part?id=${uploadId}&index=${index}`, { method: "POST", body: part });
      // The server said no (signed out, no permission): asking again would not help.
      if (response.status >= 400 && response.status < 500) return void (await readReply(response));
      if (!response.ok) throw new Error(FAILED);
      return;
    } catch (error) {
      if (attempt >= PART_ATTEMPTS) throw error instanceof TypeError ? new Error(FAILED) : error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

/**
 * Uploads one file through /api/upload and returns its id. Large files go in parts (docs/03-conventions.md §9).
 * Throws a Vietnamese message on failure. `onProgress` gets whole percents, for large files only.
 */
export async function uploadFile(
  file: File,
  purpose: "image" | "video" | "document" | "avatar",
  onProgress?: (percent: number) => void,
): Promise<UploadedFile> {
  const form = new FormData();
  form.append("purpose", purpose);
  if (file.size <= UPLOAD_PART_BYTES) {
    form.append("file", file);
  } else {
    const uploadId = crypto.randomUUID();
    const parts = Math.ceil(file.size / UPLOAD_PART_BYTES);
    onProgress?.(0);
    for (let index = 0; index < parts; index += 1) {
      await sendPart(uploadId, index, file.slice(index * UPLOAD_PART_BYTES, (index + 1) * UPLOAD_PART_BYTES));
      onProgress?.(Math.round(((index + 1) / parts) * 100));
    }
    form.append("uploadId", uploadId);
    form.append("parts", String(parts));
    form.append("name", file.name);
  }
  const response = await fetch("/api/upload", { method: "POST", body: form }).catch(() => null);
  if (!response) throw new Error(FAILED);
  return readReply<UploadedFile>(response);
}
