import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { fileBlobs } from "@/db/schema";

export async function putFileBlob(key: string, data: Uint8Array): Promise<void> {
  await db.insert(fileBlobs).values({ key, data });
}

export async function getFileBlob(key: string): Promise<Uint8Array | null> {
  const [row] = await db.select({ data: fileBlobs.data }).from(fileBlobs).where(eq(fileBlobs.key, key)).limit(1);
  return row?.data ?? null;
}
