import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_WIDTHS, type ImageWidth } from "@/lib/image-url";
import { readStored, storagePath } from "@/lib/storage";

/**
 * Small WebP copies of uploaded images, kept on the server's disk (docs/04-architecture.md §6).
 * They are only a cache: the original stays where it was uploaded, and a lost copy is made again.
 */
const CACHE_DIR = "cache/img";
const QUALITY: Record<ImageWidth, number> = { 160: 76, 480: 74, 1080: 80 };

// The server has two cores: one image at a time per core keeps pages responsive while copies are made.
const MAX_PARALLEL = 2;
sharp.concurrency(1);
sharp.cache(false);

let running = 0;
const waiting: (() => void)[] = [];

export async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  else running += 1;
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

async function readCached(key: string): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    return new Uint8Array(await readFile(storagePath(key)));
  } catch {
    return null;
  }
}

/** Writes through a temporary name so a reader never sees half a file. */
async function writeCached(key: string, data: Uint8Array): Promise<void> {
  const target = storagePath(key);
  const temporary = `${target}.${randomUUID()}.tmp`;
  await mkdir(path.dirname(target), { recursive: true });
  try {
    await writeFile(temporary, data);
    await rename(temporary, target);
  } catch (cause) {
    await rm(temporary, { force: true });
    throw cause;
  }
}

export async function toWebp(data: Uint8Array, width: ImageWidth): Promise<Uint8Array<ArrayBuffer>> {
  const output = await sharp(data, { failOn: "none" })
    .rotate() // phone photos store their orientation separately
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: QUALITY[width], effort: 3 })
    .toBuffer();
  return new Uint8Array(output);
}

const inFlight = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

/** Returns the cached copy or makes it once, even when several requests ask at the same time. */
export async function cachedImage(
  key: string,
  make: () => Promise<Uint8Array<ArrayBuffer>>,
): Promise<Uint8Array<ArrayBuffer>> {
  const cached = await readCached(key);
  if (cached) return cached;
  const pending = inFlight.get(key);
  if (pending) return pending;
  const task = (async () => {
    const data = await make();
    await writeCached(key, data).catch((cause) => console.error("[images] copy not saved", cause));
    return data;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
}

const variantKey = (fileId: string, width: ImageWidth) => `${CACHE_DIR}/${fileId}-${width}.webp`;

/**
 * Small copy of an uploaded image. The original is read from the database at most once: every other
 * width is made from the same read, so the database transfer quota is spent once per image.
 */
export async function getImageVariant(
  fileId: string,
  storageKey: string,
  width: ImageWidth,
): Promise<Uint8Array<ArrayBuffer>> {
  return cachedImage(variantKey(fileId, width), async () => {
    const { original, requested } = await withSlot(async () => {
      const data = await readStored(storageKey);
      return { original: data, requested: await toWebp(data, width) };
    });
    void (async () => {
      for (const other of IMAGE_WIDTHS) {
        if (other === width) continue;
        await cachedImage(variantKey(fileId, other), () => withSlot(() => toWebp(original, other)));
      }
    })().catch((cause) => console.error("[images] other sizes failed", cause));
    return requested;
  });
}

/** Small copy of a picture that only lives for a few days, such as an AI image. */
export async function getTemporaryVariant(id: string, storageKey: string): Promise<Uint8Array<ArrayBuffer>> {
  return cachedImage(temporaryVariantKey(id), () => withSlot(async () => toWebp(await readStored(storageKey), 480)));
}

export const temporaryVariantKey = (id: string) => `cache/ai/${id}.webp`;

/** Cached cover of a trend (docs/04-architecture.md §3.1.1). `make` supplies the source picture. */
export async function getTrendCoverImage(
  trendId: string,
  make: () => Promise<Uint8Array>,
): Promise<Uint8Array<ArrayBuffer>> {
  return cachedImage(trendCoverKey(trendId), async () => {
    const source = await make();
    return withSlot(() => toWebp(source, 480));
  });
}

export const trendCoverKey = (trendId: string) => `cache/trend/${trendId}.webp`;
