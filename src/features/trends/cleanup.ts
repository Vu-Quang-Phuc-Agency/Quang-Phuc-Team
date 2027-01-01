import "server-only";
import { and, eq, inArray, lt, notExists, sql } from "drizzle-orm";
import { stat } from "node:fs/promises";
import { db } from "@/db";
import { savedTrends, trendItems } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { emit } from "@/lib/realtime";
import { getTrendAutoCleanup, setBooleanSetting, SETTING_KEYS } from "@/lib/settings";
import { storagePath } from "@/lib/storage";
import { deleteTrendFiles } from "./video";

/** Trends are disposable: older than this they go, files and rows (docs/01-scope.md §16). */
export const TREND_KEEP_DAYS = 30;

/** Pinned trends and trends saved by anyone are never cleaned. */
function oldTrends(now: Date) {
  const cutoff = new Date(now.getTime() - TREND_KEEP_DAYS * 86_400_000);
  return and(
    lt(sql`coalesce(${trendItems.publishedAt}, ${trendItems.firstSeenAt})`, cutoff),
    eq(trendItems.isPinned, false),
    notExists(
      db
        .select({ one: sql`1` })
        .from(savedTrends)
        .where(sql`${savedTrends}.trend_id = ${trendItems}.id`),
    ),
  );
}

export async function getTrendCleanup(now = new Date()) {
  const [rows, auto] = await Promise.all([
    db.select({ videoKey: trendItems.videoKey }).from(trendItems).where(oldTrends(now)),
    getTrendAutoCleanup(),
  ]);
  const sizes = await Promise.all(
    rows.map(({ videoKey }) =>
      videoKey
        ? stat(storagePath(videoKey)).then(
            (info) => info.size,
            () => 0,
          )
        : 0,
    ),
  );
  return { count: rows.length, bytes: sizes.reduce((sum, size) => sum + size, 0), auto, keepDays: TREND_KEEP_DAYS };
}

/** `actor` is null for the daily job. */
export async function purgeOldTrends(actor: { id: string } | null, now = new Date()): Promise<{ deleted: number }> {
  const rows = await db
    .select({ id: trendItems.id, videoKey: trendItems.videoKey })
    .from(trendItems)
    .where(oldTrends(now));
  if (rows.length === 0) return { deleted: 0 };

  // The condition runs again with the delete: someone may have saved or pinned a trend meanwhile.
  const gone = await db
    .delete(trendItems)
    .where(
      and(
        inArray(
          trendItems.id,
          rows.map((row) => row.id),
        ),
        oldTrends(now),
      ),
    )
    .returning({ id: trendItems.id });
  const goneIds = new Set(gone.map((row) => row.id));
  for (const row of rows) if (goneIds.has(row.id)) await deleteTrendFiles(row.id, row.videoKey);

  await writeAudit({
    actorId: actor?.id ?? null,
    action: "trend.purged",
    targetType: "trend",
    targetId: "old",
    meta: { deleted: gone.length, keepDays: TREND_KEEP_DAYS },
  });
  await emit("trend.updated", {});
  return { deleted: gone.length };
}

export async function setTrendAutoCleanup(actor: { id: string }, enabled: boolean) {
  await setBooleanSetting(SETTING_KEYS.trendAutoCleanup, enabled);
  await writeAudit({
    actorId: actor.id,
    action: "trend.auto_cleanup",
    targetType: "trend",
    targetId: "old",
    meta: { enabled },
  });
  return { enabled };
}
