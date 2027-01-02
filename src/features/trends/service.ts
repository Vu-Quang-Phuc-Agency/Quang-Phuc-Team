import "server-only";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { files, savedTrends, trendItems, trendRuns, trendSnapshots, users } from "@/db/schema";
import { classifyNewTrendsWithAi } from "@/lib/ai-trend-classifier";
import { writeAudit } from "@/lib/audit";
import { fetchTemplate, resolveTemplateId } from "@/lib/capcut";
import { extractCapcutLinks, parseCapcutLink, templateUrl } from "@/lib/capcut-links";
import { assertCategory, listCategories } from "@/lib/categories-server";
import { AppError } from "@/lib/errors";
import { fileImageUrl } from "@/lib/image-url";
import { startOfTodayInVietnam } from "@/lib/format";
import { notifyActiveMembers, notifyAdmins } from "@/lib/notify";
import { consumeRateLimit } from "@/lib/rate-limit";
import { emit } from "@/lib/realtime";
import { getAiSettings, getTikTokTrendConfig, setTikTokTrendConfig } from "@/lib/settings";
import { normalizeTikTokUrl } from "@/lib/tiktok-link";
import {
  tiktokTrendConfigSchema,
  type TikTokTrendConfig,
  type TikTokTrendConfigInput,
} from "@/lib/tiktok-trend-config";
import { heatScore } from "./heat";
import { fetchOembed } from "./oembed";
import { CAPCUT_APP_SOURCE, type PushedTemplate } from "./schemas";
import {
  fetchConfiguredHashtag,
  hashtagSourceName,
  resolveTikTokChallengeId,
  SOUND_TREND_SOURCE,
  type RawTrend,
} from "./sources";
import { extractTrendingSounds, type TikwmChallengeVideo } from "./tiktok-challenge";
import { deleteTrendFiles, fetchSourceVideo, resolveSourceVideo, type TrendVideo } from "./video";
import { MAX_VIDEO_ATTEMPTS } from "./video-encode";

type TrendType = "capcut_edit" | "sound";

/** Admin adds a trend by link. Title, author and thumbnail come from TikTok's oEmbed. */
export async function addManualTrend(
  actor: { id: string },
  input: { url: string; type: TrendType; note: string; publishNow: boolean },
) {
  const url = normalizeTikTokUrl(input.url);
  if (!url)
    throw new AppError("VALIDATION_ERROR", "Link không hợp lệ. Hãy dán link video TikTok.", {
      url: "Link không hợp lệ.",
    });

  const [existing] = await db.select({ id: trendItems.id }).from(trendItems).where(eq(trendItems.url, url)).limit(1);
  if (existing) throw new AppError("CONFLICT", "Trend này đã có trong danh sách.", { url: "Link này đã được thêm." });

  const info = await fetchOembed(url);
  const now = new Date();
  const [row] = await db
    .insert(trendItems)
    .values({
      type: input.type,
      source: "manual",
      url,
      title: info.title,
      author: info.author,
      coverUrl: info.thumbnail,
      // Edit CapCut cards play and download the video; sound cards link to the downloader instead.
      videoUrl: input.type === "capcut_edit" ? url : null,
      status: input.publishNow ? "published" : "pending",
      note: input.note,
      addedBy: actor.id,
      publishedAt: input.publishNow ? now : null,
    })
    .returning({ id: trendItems.id });

  await writeAudit({ actorId: actor.id, action: "trend.added", targetType: "trend", targetId: row.id });
  await emit("trend.updated", { id: row.id });
  return { id: row.id };
}

const SUGGEST_LIMIT_PER_HOUR = 10;
const SUGGEST_WINDOW_MS = 60 * 60 * 1000;

/**
 * Member suggests a TikTok video or CapCut template trend. Always enters the admin `pending` queue
 * and notifies admins so they can approve in one tap (docs/01-scope.md §14).
 */
export async function suggestTrend(
  actor: { id: string; name?: string | null },
  input: { url: string; type: TrendType; note: string },
) {
  const rate = consumeRateLimit(`trend:suggest:${actor.id}`, SUGGEST_LIMIT_PER_HOUR, SUGGEST_WINDOW_MS);
  if (!rate.allowed) {
    throw new AppError("RATE_LIMITED", "Bạn đã gửi quá nhiều gợi ý trong 1 giờ. Thử lại sau nhé.");
  }

  const capcutCandidate =
    parseCapcutLink(input.url) ??
    (() => {
      const found = extractCapcutLinks(input.url)[0];
      return found ? parseCapcutLink(found) : null;
    })();

  if (capcutCandidate) {
    const templateId = await resolveTemplateId(capcutCandidate);
    if (!templateId) {
      throw new AppError("VALIDATION_ERROR", "Không đọc được link mẫu CapCut này.", {
        url: "Link mẫu CapCut không hợp lệ.",
      });
    }
    const url = templateUrl(templateId);
    const [existing] = await db.select({ id: trendItems.id }).from(trendItems).where(eq(trendItems.url, url)).limit(1);
    if (existing) {
      throw new AppError("CONFLICT", "Mẫu CapCut này đã có trong danh sách trend.", { url: "Trend này đã tồn tại." });
    }
    const page = await fetchTemplate(templateId);
    if (!page) {
      throw new AppError("NOT_FOUND", "Mẫu CapCut này không còn tồn tại.", { url: "Không tìm thấy mẫu trên CapCut." });
    }
    const title = page.title || "Mẫu CapCut";
    const [row] = await db
      .insert(trendItems)
      .values({
        type: "capcut_edit",
        source: "member_suggest",
        url,
        title,
        author: page.author.name,
        coverUrl: page.coverUrl,
        videoUrl: url,
        useCount: page.usageCount,
        status: "pending",
        note: input.note,
        addedBy: actor.id,
        publishedAt: null,
      })
      .returning({ id: trendItems.id });

    await writeAudit({ actorId: actor.id, action: "trend.suggested", targetType: "trend", targetId: row.id });
    await notifyAdmins({
      type: "trend.suggested",
      title: "Thành viên gợi ý trend mới",
      body: `${actor.name ? `${actor.name}: ` : ""}${title}`,
      link: "/admin/trends",
      exceptUserId: actor.id,
    });
    await emit("trend.updated", { id: row.id });
    return { id: row.id };
  }

  const tiktokUrl = normalizeTikTokUrl(input.url);
  if (!tiktokUrl) {
    throw new AppError("VALIDATION_ERROR", "Link không hợp lệ. Hãy dán link video TikTok hoặc mẫu CapCut.", {
      url: "Chỉ hỗ trợ link TikTok hoặc CapCut.",
    });
  }

  const [existing] = await db
    .select({ id: trendItems.id })
    .from(trendItems)
    .where(eq(trendItems.url, tiktokUrl))
    .limit(1);
  if (existing) {
    throw new AppError("CONFLICT", "Trend này đã có trong danh sách.", { url: "Link này đã được thêm." });
  }

  const info = await fetchOembed(tiktokUrl);
  const [row] = await db
    .insert(trendItems)
    .values({
      type: input.type,
      source: "member_suggest",
      url: tiktokUrl,
      title: info.title,
      author: info.author,
      coverUrl: info.thumbnail,
      videoUrl: input.type === "capcut_edit" ? tiktokUrl : null,
      status: "pending",
      note: input.note,
      addedBy: actor.id,
      publishedAt: null,
    })
    .returning({ id: trendItems.id });

  await writeAudit({ actorId: actor.id, action: "trend.suggested", targetType: "trend", targetId: row.id });
  await notifyAdmins({
    type: "trend.suggested",
    title: "Thành viên gợi ý trend mới",
    body: `${actor.name ? `${actor.name}: ` : ""}${info.title || "Có trend mới chờ duyệt"}`,
    link: "/admin/trends",
    exceptUserId: actor.id,
  });
  await emit("trend.updated", { id: row.id });
  return { id: row.id };
}

export async function setTrendStatus(actor: { id: string }, id: string, status: "published" | "rejected" | "pending") {
  const [before] = await db
    .select({ status: trendItems.status, title: trendItems.title })
    .from(trendItems)
    .where(eq(trendItems.id, id))
    .limit(1);
  if (!before) throw new AppError("NOT_FOUND");
  await db
    .update(trendItems)
    .set({
      status,
      publishedAt: status === "published" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(trendItems.id, id));
  await writeAudit({ actorId: actor.id, action: `trend.${status}`, targetType: "trend", targetId: id });
  if (status === "published" && before.status !== "published") {
    await notifyActiveMembers({
      type: "trend.published",
      title: "Trend mới hôm nay",
      body: before.title || "Có trend mới được đội ngũ chọn",
      link: "/trends",
      exceptUserId: actor.id,
    });
  }
  await emit("trend.updated", { id });
  return { id, status };
}
export async function setTrendPinned(actor: { id: string }, id: string, pinned: boolean) {
  const result = await db
    .update(trendItems)
    .set({ isPinned: pinned, updatedAt: new Date() })
    .where(eq(trendItems.id, id))
    .returning({ id: trendItems.id });
  if (result.length === 0) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: pinned ? "trend.pinned" : "trend.unpinned",
    targetType: "trend",
    targetId: id,
  });
  await emit("trend.updated", { id });
  return { id, pinned };
}

/** Card cover: the admin's uploaded image wins over our copy of the source thumbnail. */
function coverOf(row: { id: string; coverFileId: string | null; coverUrl: string | null; hasVideo: boolean }) {
  if (row.coverFileId) return fileImageUrl(row.coverFileId, 480);
  return row.coverUrl || row.hasVideo ? `/api/trends/${row.id}/cover` : null;
}

export async function updateTrend(
  actor: { id: string },
  input: { id: string; title: string; note: string; categoryId: string | null; coverFileId: string | null },
) {
  const [before] = await db
    .select({ title: trendItems.title, categoryId: trendItems.categoryId, coverFileId: trendItems.coverFileId })
    .from(trendItems)
    .where(eq(trendItems.id, input.id))
    .limit(1);
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy trend này. Hãy tải lại trang.");
  const categoryId = await assertCategory("trend", input.categoryId);
  if (input.coverFileId && input.coverFileId !== before.coverFileId) {
    const [file] = await db.select({ kind: files.kind }).from(files).where(eq(files.id, input.coverFileId)).limit(1);
    if (file?.kind !== "image") throw new AppError("VALIDATION_ERROR", "Ảnh bìa phải là ảnh. Hãy tải lại ảnh.");
  }
  await db
    .update(trendItems)
    .set({ title: input.title, note: input.note, categoryId, coverFileId: input.coverFileId, updatedAt: new Date() })
    .where(eq(trendItems.id, input.id));
  await writeAudit({
    actorId: actor.id,
    action: "trend.updated",
    targetType: "trend",
    targetId: input.id,
    meta: {
      title: input.title,
      categoryChanged: before.categoryId !== categoryId,
      coverChanged: before.coverFileId !== input.coverFileId,
    },
  });
  await emit("trend.updated", { id: input.id });
  return { id: input.id };
}

export async function deleteTrend(actor: { id: string }, id: string) {
  const [before] = await db
    .select({ title: trendItems.title, status: trendItems.status, videoKey: trendItems.videoKey })
    .from(trendItems)
    .where(eq(trendItems.id, id))
    .limit(1);
  if (!before) throw new AppError("NOT_FOUND");

  await db.delete(trendItems).where(eq(trendItems.id, id));
  await deleteTrendFiles(id, before.videoKey);
  await writeAudit({
    actorId: actor.id,
    action: "trend.deleted",
    targetType: "trend",
    targetId: id,
    meta: { title: before.title, status: before.status },
  });
  await emit("trend.updated", { id });
  return { id };
}

/**
 * Members see published trends. `saved` shows the viewer's saved items.
 * `newest` (the /trends timeline, docs/01-scope.md §12.2) sorts by publish date; `hot` (home page) by heat.
 */
export async function listFeed(
  input: { type: TrendType | "saved"; range: "all" | "today" | "week" },
  userId: string,
  limit = 100,
  order: "newest" | "hot" = "newest",
) {
  const take = Math.min(Math.max(limit, 1), 100);
  const shownAt = sql<Date>`coalesce(${trendItems.publishedAt}, ${trendItems.firstSeenAt})`;
  const conditions = [eq(trendItems.status, "published")];
  // "all" (default) has no date limit; the time filter is optional (docs/01-scope.md §12.2).
  if (input.range === "today") conditions.push(gte(shownAt, startOfTodayInVietnam()));
  if (input.range === "week") conditions.push(gte(shownAt, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)));
  if (input.type !== "saved") conditions.push(eq(trendItems.type, input.type));
  else
    conditions.push(
      sql`${trendItems.id} in (select ${savedTrends.trendId} from ${savedTrends} where ${savedTrends.userId} = ${userId})`,
    );

  const rows = await db
    .select({
      id: trendItems.id,
      type: trendItems.type,
      url: trendItems.url,
      title: trendItems.title,
      author: trendItems.author,
      coverUrl: trendItems.coverUrl,
      coverFileId: trendItems.coverFileId,
      categoryId: trendItems.categoryId,
      soundName: trendItems.soundName,
      source: trendItems.source,
      useCount: trendItems.useCount,
      heatScore: trendItems.heatScore,
      isPinned: trendItems.isPinned,
      firstSeenAt: trendItems.firstSeenAt,
      publishedAt: shownAt.mapWith(trendItems.publishedAt),
      note: trendItems.note,
      hasVideo: sql<boolean>`${trendItems.videoUrl} is not null`,
      // Video cards only play once the H.264 copy is saved on the VPS (docs/04-architecture.md §3.1.1).
      videoReady: sql<boolean>`${trendItems.videoKey} is not null`,
      videoGaveUp: sql<boolean>`${trendItems.videoKey} is null and ${trendItems.videoAttempts} >= ${MAX_VIDEO_ATTEMPTS}`,
      saved: sql<boolean>`exists (select 1 from ${savedTrends} where ${savedTrends.trendId} = ${trendItems.id} and ${savedTrends.userId} = ${userId})`,
    })
    .from(trendItems)
    .where(and(...conditions))
    .orderBy(
      ...(order === "hot"
        ? [desc(trendItems.isPinned), desc(trendItems.heatScore), desc(trendItems.firstSeenAt)]
        : [desc(shownAt), desc(trendItems.firstSeenAt)]),
    )
    .limit(take);
  return rows.map(({ coverFileId, ...row }) => ({
    ...row,
    coverUrl: coverOf({ ...row, coverFileId }),
  }));
}

export async function listQueue(status: "pending" | "published" | "rejected") {
  const rows = await db
    .select({
      id: trendItems.id,
      type: trendItems.type,
      url: trendItems.url,
      title: trendItems.title,
      author: trendItems.author,
      coverUrl: trendItems.coverUrl,
      coverFileId: trendItems.coverFileId,
      hasVideo: sql<boolean>`${trendItems.videoUrl} is not null`,
      categoryId: trendItems.categoryId,
      heatScore: trendItems.heatScore,
      isPinned: trendItems.isPinned,
      note: trendItems.note,
      source: trendItems.source,
      firstSeenAt: trendItems.firstSeenAt,
      addedByName: users.name,
    })
    .from(trendItems)
    .leftJoin(users, eq(users.id, trendItems.addedBy))
    .where(eq(trendItems.status, status))
    .orderBy(desc(trendItems.isPinned), desc(trendItems.heatScore), desc(trendItems.firstSeenAt))
    .limit(200);
  return rows.map((row) => ({ ...row, cover: coverOf(row) }));
}

export async function toggleSavedTrend(userId: string, trendId: string) {
  const [row] = await db
    .select({ trendId: savedTrends.trendId })
    .from(savedTrends)
    .where(and(eq(savedTrends.userId, userId), eq(savedTrends.trendId, trendId)))
    .limit(1);
  if (row) {
    await db.delete(savedTrends).where(and(eq(savedTrends.userId, userId), eq(savedTrends.trendId, trendId)));
    return { saved: false };
  }
  await db.insert(savedTrends).values({ userId, trendId });
  return { saved: true };
}

type UpsertResult = { found: number; created: number };

/** Snapshots closer than this keep the previous heat score (docs/04-architecture.md §3.1). */
const MIN_HEAT_GAP_HOURS = 1;

function extractSoundParam(url: string): string | null {
  try {
    return new URL(url).searchParams.get("sound");
  } catch {
    return null;
  }
}

async function existingSoundUrlByMusicId(): Promise<Map<string, string>> {
  const rows = await db.select({ url: trendItems.url }).from(trendItems).where(eq(trendItems.type, "sound"));
  const map = new Map<string, string>();
  for (const row of rows) {
    const soundId = extractSoundParam(row.url);
    if (soundId && !map.has(soundId)) map.set(soundId, row.url);
  }
  return map;
}

/**
 * Shared by the scan and pushed sources: upsert items by URL, store a snapshot,
 * and recompute heat from the previous snapshot. New items start as `pending`
 * unless `publish` is set (the CapCut app source, docs/04-architecture.md §3.1.1).
 * Existing items keep their status: an item an admin hid stays hidden.
 */
async function upsertTrends(
  sourceName: string,
  rawItems: RawTrend[],
  now: Date,
  publish: boolean,
): Promise<UpsertResult> {
  // Reuse the original URL for already-tracked sounds so a different top video never creates a duplicate sound card.
  let items = rawItems;
  if (rawItems.some((item) => item.type === "sound" && item.musicId)) {
    const soundMap = await existingSoundUrlByMusicId();
    items = rawItems.map((item) => {
      if (item.type === "sound" && item.musicId) {
        const canonicalUrl = soundMap.get(item.musicId);
        if (canonicalUrl) return { ...item, url: canonicalUrl };
      }
      return item;
    });
  }

  const urls = items.map((item) => item.url);

  const existingRows = urls.length ? await db.select().from(trendItems).where(inArray(trendItems.url, urls)) : [];
  const existingByUrl = new Map(existingRows.map((row) => [row.url, row]));
  const newItems = items.filter((item) => !existingByUrl.has(item.url));

  const inserted = newItems.length
    ? await db
        .insert(trendItems)
        .values(
          newItems.map((item) => ({
            type: item.type,
            source: sourceName,
            url: item.url,
            title: item.title,
            author: item.author,
            coverUrl: item.coverUrl,
            soundName: item.soundName,
            viewCount: item.viewCount,
            useCount: item.useCount,
            videoUrl: item.videoUrl ?? null,
            note: item.note ?? "",
            categoryId: item.categoryId ?? null,
            firstSeenAt: now,
            status: publish ? ("published" as const) : ("pending" as const),
            publishedAt: publish ? now : null,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: trendItems.id, url: trendItems.url })
    : [];

  const idByUrl = new Map(existingRows.map((row) => [row.url, row.id]));
  for (const row of inserted) idByUrl.set(row.url, row.id);
  const missingUrls = urls.filter((url) => !idByUrl.has(url));
  if (missingUrls.length > 0) {
    const rows = await db
      .select({ id: trendItems.id, url: trendItems.url })
      .from(trendItems)
      .where(inArray(trendItems.url, missingUrls));
    for (const row of rows) idByUrl.set(row.url, row.id);
  }

  const trendIds = [...new Set(idByUrl.values())];
  // DISTINCT ON fetches only the latest snapshot per trend instead of the whole history.
  const previousRows = trendIds.length
    ? await db
        .selectDistinctOn([trendSnapshots.trendId], {
          trendId: trendSnapshots.trendId,
          viewCount: trendSnapshots.viewCount,
          useCount: trendSnapshots.useCount,
          capturedAt: trendSnapshots.capturedAt,
        })
        .from(trendSnapshots)
        .where(inArray(trendSnapshots.trendId, trendIds))
        .orderBy(trendSnapshots.trendId, desc(trendSnapshots.capturedAt))
    : [];
  const previousByTrend = new Map(
    previousRows.map((row) => [
      row.trendId,
      { viewCount: row.viewCount, useCount: row.useCount, capturedAt: row.capturedAt },
    ]),
  );

  const snapshots: { trendId: string; viewCount: number | null; useCount: number | null; capturedAt: Date }[] = [];
  const updates: { trendId: string; values: Partial<typeof trendItems.$inferInsert> }[] = [];
  for (const item of items) {
    const trendId = idByUrl.get(item.url);
    if (!trendId) continue;
    const existing = existingByUrl.get(item.url);
    const previous = previousByTrend.get(trendId);
    const firstSeen = existing?.firstSeenAt ?? now;
    const current = item.viewCount ?? item.useCount;
    const hoursBetween = previous ? (now.getTime() - previous.capturedAt.getTime()) / 3_600_000 : 0;
    let score: number;
    if (existing && previous && hoursBetween < MIN_HEAT_GAP_HOURS) {
      // Two readings minutes apart say nothing about growth: keep the last score instead of dropping to 0.
      score = existing.heatScore;
    } else if (!previous && item.postedAt && item.postedAt < now) {
      // No earlier snapshot yet: treat the upstream post time as a zero reading.
      const hoursSincePosted = (now.getTime() - item.postedAt.getTime()) / 3_600_000;
      score = heatScore({
        previousViews: 0,
        currentViews: item.useCount ?? current,
        hoursBetween: hoursSincePosted,
        hoursSinceFirstSeen: hoursSincePosted,
      });
    } else {
      score = heatScore({
        previousViews: previous?.viewCount ?? previous?.useCount ?? null,
        currentViews: current,
        hoursBetween,
        hoursSinceFirstSeen: (now.getTime() - firstSeen.getTime()) / 3_600_000,
      });
    }
    snapshots.push({ trendId, viewCount: item.viewCount, useCount: item.useCount, capturedAt: now });
    updates.push({
      trendId,
      values: existing
        ? {
            viewCount: item.viewCount,
            useCount: item.useCount,
            title: item.title || existing.title,
            coverUrl: item.coverUrl ?? existing.coverUrl,
            // A video found later is added, but a saved one is never swapped (its file is on disk).
            ...(existing.videoUrl === null && item.videoUrl
              ? { videoUrl: item.videoUrl, author: item.author || existing.author }
              : {}),
            heatScore: score,
            updatedAt: now,
          }
        : { heatScore: score },
    });
  }

  // One transaction per source: a failure never leaves snapshots without their item updates.
  await db.transaction(async (tx) => {
    if (snapshots.length > 0) await tx.insert(trendSnapshots).values(snapshots);
    await Promise.all(
      updates.map((update) => tx.update(trendItems).set(update.values).where(eq(trendItems.id, update.trendId))),
    );
  });

  return { found: items.length, created: inserted.length };
}

/** Records a run around one source so admins can see which source is failing. */
async function recordRun(sourceName: string, now: Date, task: () => Promise<UpsertResult>) {
  const [run] = await db
    .insert(trendRuns)
    .values({ source: sourceName, startedAt: now })
    .returning({ id: trendRuns.id });
  try {
    const result = await task();
    await db
      .update(trendRuns)
      .set({ ok: true, finishedAt: new Date(), foundCount: result.found, newCount: result.created })
      .where(eq(trendRuns.id, run.id));
    return { source: sourceName, ok: true, ...result };
  } catch (error) {
    await db
      .update(trendRuns)
      .set({
        ok: false,
        finishedAt: new Date(),
        error: error instanceof Error ? error.message.slice(0, 500) : "unknown",
      })
      .where(eq(trendRuns.id, run.id));
    return { source: sourceName, ok: false, found: 0, created: 0, error };
  }
}

/**
 * "Quét TikTok" & twice-daily scheduled scan (docs/01-scope.md §14):
 * - Scans every enabled hashtag from `settings.tiktok_trend_config`
 * - Aggregates rising VN Sound trends from the same raw video pool (zero extra TikWM calls)
 * - Optionally filters spam & auto-categorizes brand-new items using configured 0đ AI chat providers
 */
export async function runScan(now: Date = new Date()) {
  const config = await getTikTokTrendConfig();
  const enabledHashtags = config.hashtags.filter((entry) => entry.enabled);
  if (enabledHashtags.length === 0) return [];

  const nowSeconds = now.getTime() / 1000;
  const allEnabledTags = enabledHashtags.map((entry) => entry.tag);

  const fetched = await Promise.all(
    enabledHashtags.map((entry) => fetchConfiguredHashtag(entry, config, allEnabledTags, nowSeconds)),
  );

  // Persist any newly resolved challenge IDs so future scans skip lookup calls.
  let configChanged = false;
  const resolvedByTag = new Map(
    fetched.filter((item) => item.resolvedChallengeId).map((item) => [item.entry.tag, item.resolvedChallengeId]),
  );
  const updatedHashtags = config.hashtags.map((entry) => {
    const resolved = resolvedByTag.get(entry.tag);
    if (!entry.challengeId && resolved) {
      configChanged = true;
      return { ...entry, challengeId: resolved };
    }
    return entry;
  });
  if (configChanged) {
    await setTikTokTrendConfig({ ...config, hashtags: updatedHashtags });
  }

  const allRawVideos: TikwmChallengeVideo[] = [];
  for (const item of fetched) {
    if (!item.error) allRawVideos.push(...item.rawVideos);
  }

  const soundTrends =
    config.autoDetectSounds && allRawVideos.length > 0
      ? extractTrendingSounds(allRawVideos, nowSeconds, { days: config.maxAgeDays })
      : [];

  // Optional 0đ AI spam filtering & auto-categorization — runs ONLY on genuinely new items.
  let droppedUrls = new Set<string>();
  const aiMetaByUrl = new Map<string, { categoryId: string | null; note: string }>();
  if (config.aiFilterEnabled) {
    const allCandidates: RawTrend[] = [];
    const seenCandidateUrls = new Set<string>();
    for (const item of fetched) {
      for (const trend of item.trends) {
        if (!seenCandidateUrls.has(trend.url)) {
          seenCandidateUrls.add(trend.url);
          allCandidates.push(trend);
        }
      }
    }
    for (const sound of soundTrends) {
      if (!seenCandidateUrls.has(sound.url)) {
        seenCandidateUrls.add(sound.url);
        allCandidates.push(sound);
      }
    }

    if (allCandidates.length > 0) {
      const [existingRows, existingSounds, aiSettings, categories] = await Promise.all([
        db
          .select({ url: trendItems.url })
          .from(trendItems)
          .where(
            inArray(
              trendItems.url,
              allCandidates.map((c) => c.url),
            ),
          ),
        existingSoundUrlByMusicId(),
        getAiSettings(),
        listCategories("trend"),
      ]);
      const existingUrlSet = new Set(existingRows.map((r) => r.url));
      const brandNew = allCandidates.filter((c) => {
        if (existingUrlSet.has(c.url)) return false;
        if (c.type === "sound" && c.musicId && existingSounds.has(c.musicId)) return false;
        return true;
      });

      if (brandNew.length > 0) {
        try {
          const verdicts = await classifyNewTrendsWithAi(brandNew, categories, aiSettings);
          droppedUrls = new Set<string>();
          for (const [idx, verdict] of verdicts.entries()) {
            const candidate = brandNew[idx];
            if (!candidate) continue;
            if (!verdict.keep) {
              droppedUrls.add(candidate.url);
            } else {
              aiMetaByUrl.set(candidate.url, { categoryId: verdict.categoryId, note: verdict.note });
            }
          }
        } catch (error) {
          console.warn("[trends] AI filter skipped:", error instanceof Error ? error.message : "unknown");
        }
      }
    }
  }

  const applyAi = (items: RawTrend[]): RawTrend[] =>
    items
      .filter((item) => !droppedUrls.has(item.url))
      .map((item) => {
        const meta = aiMetaByUrl.get(item.url);
        if (!meta) return item;
        return {
          ...item,
          categoryId: meta.categoryId ?? item.categoryId ?? null,
          note: item.note ? (meta.note ? `${item.note} · ${meta.note}`.slice(0, 200) : item.note) : meta.note,
        };
      });

  const outcomes = await Promise.all([
    ...fetched.map((item) =>
      recordRun(item.sourceName, now, async () => {
        if (item.error) throw item.error;
        return upsertTrends(item.sourceName, applyAi(item.trends), now, true);
      }),
    ),
    ...(config.autoDetectSounds && allRawVideos.length > 0
      ? [
          recordRun(SOUND_TREND_SOURCE, now, async () =>
            upsertTrends(SOUND_TREND_SOURCE, applyAi(soundTrends), now, true),
          ),
        ]
      : []),
  ]);

  const results = outcomes.map(({ source, ok, found, created, error }) => ({
    source,
    ok,
    found,
    created,
    error: ok ? null : error instanceof Error ? error.message.slice(0, 200) : "Lỗi không rõ",
  }));

  const created = results.reduce((sum, result) => sum + result.created, 0);
  if (created > 0) {
    await notifyActiveMembers({
      type: "trend.published",
      title: "Trend TikTok mới",
      body: `Có ${created} trend mới trong mục Trend.`,
      link: "/trends",
    });
  }
  if (results.length > 0) await emit("trend.updated", {});
  return results;
}

export async function getTikTokTrendConfigForAdmin() {
  const [config, ai] = await Promise.all([getTikTokTrendConfig(), getAiSettings()]);
  const aiConfigured = Boolean(ai.groqApiKey.trim() || ai.geminiApiKey.trim() || ai.openrouterApiKey.trim());
  return { config, aiConfigured };
}

export async function updateTikTokTrendConfig(
  actor: { id: string },
  rawInput: TikTokTrendConfigInput,
): Promise<TikTokTrendConfig> {
  const parsed = tiktokTrendConfigSchema.parse(rawInput);

  // Resolve challenge IDs for newly added hashtags so typos are caught right when saving.
  const resolvedHashtags = [];
  for (const entry of parsed.hashtags) {
    if (entry.challengeId) {
      resolvedHashtags.push(entry);
      continue;
    }
    const id = await resolveTikTokChallengeId(entry.tag);
    if (!id) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Không tìm thấy hashtag #${entry.tag} trên TikTok. Hãy kiểm tra lại chính tả.`,
      );
    }
    resolvedHashtags.push({ ...entry, challengeId: id });
  }

  const nextConfig: TikTokTrendConfig = { ...parsed, hashtags: resolvedHashtags };
  await setTikTokTrendConfig(nextConfig);
  await writeAudit({
    actorId: actor.id,
    action: "trend.config_updated",
    targetType: "settings",
    targetId: "tiktok_trend_config",
    meta: {
      hashtags: nextConfig.hashtags.length,
      enabledHashtags: nextConfig.hashtags.filter((h) => h.enabled).length,
      watchlistAuthors: nextConfig.watchlistAuthors.length,
      maxAgeDays: nextConfig.maxAgeDays,
      minViews: nextConfig.minViews,
      autoScanEnabled: nextConfig.autoScanEnabled,
      autoDetectSounds: nextConfig.autoDetectSounds,
      aiFilterEnabled: nextConfig.aiFilterEnabled,
    },
  });
  await emit("trend.updated", {});
  return nextConfig;
}

/** CapCut templates pushed by the app scanner (docs/04-architecture.md §3.1.1). Published straight away. */
export async function ingestCapcutAppTrends(items: PushedTemplate[], now: Date = new Date()) {
  const raw: RawTrend[] = items.map((item) => ({
    type: "capcut_edit",
    url: templateUrl(item.templateId),
    title: item.title,
    author: item.author,
    coverUrl: item.coverUrl,
    soundName: null,
    viewCount: item.viewCount,
    useCount: item.useCount,
    postedAt: item.postedAt,
    videoUrl: templateUrl(item.templateId),
  }));
  const outcome = await recordRun(CAPCUT_APP_SOURCE, now, () => upsertTrends(CAPCUT_APP_SOURCE, raw, now, true));
  if (!outcome.ok) throw outcome.error instanceof Error ? outcome.error : new Error("Không lưu được trend.");

  if (outcome.created > 0) {
    await notifyActiveMembers({
      type: "trend.published",
      title: "Mẫu CapCut mới đang hot",
      body: `Có ${outcome.created} mẫu CapCut mới trong mục Trend.`,
      link: "/trends",
    });
  }
  await emit("trend.updated", {});
  return { found: outcome.found, created: outcome.created };
}

const videoCache = new Map<string, { video: TrendVideo | null; expiresAt: number }>();
const VIDEO_CACHE_MS = 60 * 60 * 1000;
const VIDEO_CACHE_MAX = 500;

/** A published Edit CapCut trend's video: the file saved on the VPS, if any (docs/04-architecture.md §3.1.1). */
export async function getTrendVideoInfo(trendId: string): Promise<{ title: string; videoKey: string | null }> {
  const [row] = await db
    .select({
      title: trendItems.title,
      status: trendItems.status,
      videoUrl: trendItems.videoUrl,
      videoKey: trendItems.videoKey,
    })
    .from(trendItems)
    .where(eq(trendItems.id, trendId))
    .limit(1);
  if (!row || row.status !== "published" || !row.videoUrl) throw new AppError("NOT_FOUND");
  return { title: row.title, videoKey: row.videoKey };
}

/**
 * Fallback while a trend's video is not saved yet: a fresh source link (CapCut preview or watermark-free
 * TikTok MP4), kept for 1 hour because both kinds of link expire. Null when the source has no video.
 */
export async function getTrendVideo(trendId: string): Promise<TrendVideo | null> {
  const cached = videoCache.get(trendId);
  if (cached && cached.expiresAt > Date.now()) return cached.video;

  const [row] = await db
    .select({ videoUrl: trendItems.videoUrl, title: trendItems.title, status: trendItems.status })
    .from(trendItems)
    .where(eq(trendItems.id, trendId))
    .limit(1);
  if (!row || row.status !== "published" || !row.videoUrl) throw new AppError("NOT_FOUND");

  const video = await resolveSourceVideo(row.videoUrl, row.title);
  if (videoCache.size >= VIDEO_CACHE_MAX) videoCache.clear();
  videoCache.set(trendId, { video, expiresAt: Date.now() + VIDEO_CACHE_MS });
  return video;
}

/** Streams the source video through the server for a real file download (fallback path). */
export async function fetchTrendVideoFile(video: TrendVideo): Promise<Response> {
  return fetchSourceVideo(video);
}

export async function listRecentRuns(limit = 20) {
  return db.select().from(trendRuns).orderBy(desc(trendRuns.startedAt)).limit(limit);
}

/** Admin status card: which automatic sources are active and how their latest scans went. */
export async function getScanStatus() {
  const [config, runs] = await Promise.all([getTikTokTrendConfig(), listRecentRuns(12)]);
  const sources = [
    ...config.hashtags.filter((entry) => entry.enabled).map((entry) => hashtagSourceName(entry.tag)),
    ...(config.autoDetectSounds ? [SOUND_TREND_SOURCE] : []),
  ];
  return {
    sources,
    runs,
    autoScanEnabled: config.autoScanEnabled,
  };
}
