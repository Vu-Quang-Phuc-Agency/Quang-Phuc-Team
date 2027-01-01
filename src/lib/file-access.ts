import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  articleAttachments,
  articles,
  feedbackSubmissions,
  files,
  guides,
  materials,
  trendItems,
  users,
} from "@/db/schema";

export type FileAccess = {
  file: typeof files.$inferSelect;
  /** Someone's avatar, or used by published content (docs/03-conventions.md §10). */
  memberCanRead: boolean;
  /** Attached to a feedback report: only `feedback:manage` may open it. */
  isFeedback: boolean;
  isMaterial: boolean;
};

// Only "members may read this" is remembered: a draft that gets published must open straight away.
const TTL_MS = 60_000;
const MAX_ENTRIES = 5_000;
const readable = new Map<string, { access: FileAccess; expires: number }>();

/**
 * Loads a file and who may read it in one query. Null when the file does not exist.
 * Drizzle prints column names without their table here, so a subquery must never compare the columns of two tables.
 */
export async function getFileAccess(id: string): Promise<FileAccess | null> {
  const known = readable.get(id);
  if (known && known.expires > Date.now()) return known.access;
  readable.delete(id);

  const [row] = await db
    .select({
      file: files,
      memberCanRead: sql<boolean>`(
        exists (select 1 from ${users} where ${users.image} = ${`/api/files/${id}`})
        or exists (select 1 from ${guides} where ${guides.status} = 'published' and ${guides.deletedAt} is null
          and (${guides.thumbnailFileId} = ${id} or ${guides.videoFileId} = ${id}))
        or exists (select 1 from ${materials} where ${materials.status} = 'published' and ${materials.deletedAt} is null
          and ${materials.processedFileId} = ${id})
        or exists (select 1 from ${articles} where ${articles.status} = 'published' and ${articles.deletedAt} is null
          and ${articles.coverFileId} = ${id})
        or exists (select 1 from ${articleAttachments} where ${articleAttachments.fileId} = ${id}
          and ${articleAttachments.articleId} in (select ${articles.id} from ${articles}
            where ${articles.status} = 'published' and ${articles.deletedAt} is null))
        or exists (select 1 from ${trendItems} where ${trendItems.status} = 'published'
          and ${trendItems.coverFileId} = ${id})
      )`,
      isFeedback: sql<boolean>`exists (select 1 from ${feedbackSubmissions}
        where ${feedbackSubmissions.attachmentId} = ${id})`,
      isMaterial: sql<boolean>`exists (select 1 from ${materials} where ${materials.processedFileId} = ${id})`,
    })
    .from(files)
    .where(eq(files.id, id))
    .limit(1);
  if (!row) return null;

  if (row.memberCanRead) {
    if (readable.size >= MAX_ENTRIES) readable.clear();
    readable.set(id, { access: row, expires: Date.now() + TTL_MS });
  }
  return row;
}
