import "server-only";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/errors";
import { storagePath } from "@/lib/storage";

/** Parts of a large upload wait here until the last one arrives (docs/03-conventions.md §9). */
const PARTS_DIR = "tmp/upload";
const ABANDONED_MS = 24 * 3_600_000;

/** Both ids are checked to be UUID-like by the callers; the user id keeps uploads of two people apart. */
const folderOf = (userId: string, uploadId: string) =>
  storagePath(`${PARTS_DIR}/${userId.replace(/[^\w-]/g, "")}_${uploadId}`);

async function removeAbandoned() {
  const root = storagePath(PARTS_DIR);
  const names = await readdir(root).catch(() => []);
  for (const name of names) {
    const folder = path.join(root, name);
    const info = await stat(folder).catch(() => null);
    if (info && Date.now() - info.mtimeMs > ABANDONED_MS) await rm(folder, { recursive: true, force: true });
  }
}

/** Sending the same part again replaces it, so the browser can retry safely. */
export async function savePart(userId: string, uploadId: string, index: number, data: Uint8Array): Promise<void> {
  if (index === 0) await removeAbandoned();
  const folder = folderOf(userId, uploadId);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, `${index}.tmp`), data);
  await rename(path.join(folder, `${index}.tmp`), path.join(folder, `${index}.part`));
}

/** Joins the parts and forgets them, whether the file turns out to be valid or not. */
export async function takeParts(userId: string, uploadId: string, count: number): Promise<Uint8Array<ArrayBuffer>> {
  const folder = folderOf(userId, uploadId);
  try {
    const parts: Uint8Array[] = [];
    for (let index = 0; index < count; index += 1) parts.push(await readFile(path.join(folder, `${index}.part`)));
    const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
    let offset = 0;
    for (const part of parts) {
      whole.set(part, offset);
      offset += part.byteLength;
    }
    return whole;
  } catch {
    throw new AppError("VALIDATION_ERROR", "Tệp gửi lên chưa đủ. Hãy chọn lại tệp.");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
