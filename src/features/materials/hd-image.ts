import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import sharp from "sharp";
import { db } from "@/db";
import { files, materials } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { cachedImage, withSlot } from "@/lib/image-variants";
import { readStored } from "@/lib/storage";
import { materialDownloadName } from "./download-name";
import { HD_MAX_HEIGHT, HD_MAX_WIDTH, originalCropBox } from "./hd-crop";

const HD_QUALITY = 95;

const originalFile = alias(files, "original_file");
const processedFile = alias(files, "processed_file");

export type MaterialDownload = { data: Uint8Array<ArrayBuffer>; name: string };

/**
 * The 9:16 picture a Kho tư liệu download gives: cut from the original at its own size, where
 * the original is bigger than the 1080×1920 copy shown on the site (docs/04-architecture.md §3.5).
 * Members only get published items; `includeDrafts` is for editors.
 */
export async function getMaterialDownload(id: string, includeDrafts: boolean): Promise<MaterialDownload> {
  const [row] = await db
    .select({
      id: materials.id,
      status: materials.status,
      fitMode: materials.fitMode,
      cropPosition: materials.cropPosition,
      processedFileId: materials.processedFileId,
      originalKey: originalFile.storageKey,
      processedKey: processedFile.storageKey,
    })
    .from(materials)
    .innerJoin(processedFile, eq(processedFile.id, materials.processedFileId))
    .leftJoin(originalFile, eq(originalFile.id, materials.originalFileId))
    .where(and(eq(materials.id, id), isNull(materials.deletedAt)))
    .limit(1);
  if (!row || (!includeDrafts && row.status !== "published")) {
    throw new AppError("NOT_FOUND", "Không tìm thấy ảnh tư liệu này.");
  }

  const name = materialDownloadName(row.processedFileId);
  const processed = async () => new Uint8Array(await readStored(row.processedKey));
  if (row.fitMode !== "crop" || !row.originalKey) return { data: await processed(), name };

  const originalKey = row.originalKey;
  try {
    const data = await cachedImage(`cache/img/${row.id}-hd-${row.cropPosition}.jpg`, () =>
      withSlot(async () => (await cropOriginal(await readStored(originalKey), row.cropPosition)) ?? processed()),
    );
    return { data, name };
  } catch (cause) {
    // A picture the cutter cannot read still downloads: fall back to the 1080×1920 copy.
    console.error("[materials] sharp download failed", row.id, cause);
    return { data: await processed(), name };
  }
}

/**
 * Null when the original is smaller than the copy already made on upload. Always encoded again,
 * so the original's hidden details (camera, place) never reach members.
 */
async function cropOriginal(data: Uint8Array, position: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const rotated = await sharp(data, { failOn: "none" }).rotate().toBuffer({ resolveWithObject: true });
  const box = originalCropBox(rotated.info.width, rotated.info.height, position);
  if (!box) return null;
  const output = await sharp(rotated.data)
    .extract(box)
    .resize({ width: HD_MAX_WIDTH, height: HD_MAX_HEIGHT, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: HD_QUALITY, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(output);
}
