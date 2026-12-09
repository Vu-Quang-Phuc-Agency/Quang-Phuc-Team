import "server-only";
import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { savedTrends, skills, trendItems, trendRuns, trendSnapshots, users } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { startOfTodayInVietnam } from "@/lib/format";
import { emit } from "@/lib/realtime";
import { notifyActiveMembers } from "@/lib/notify";
import { getBooleanSetting, SETTING_KEYS } from "@/lib/settings";
import { normalizeTikTokUrl } from "@/lib/tiktok-link";
import { heatScore } from "./heat";
import { fetchOembed } from "./oembed";
import { TREND_SOURCES, type TrendSource } from "./sources";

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
      link: "/trend",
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

/** Members see published trends. `saved` shows the viewer's saved items. */
export async function listFeed(
  input: { type: "capcut_edit" | "sound" | "saved"; range: "today" | "week" },
  userId: string,
  limit = 100,
) {
  const take = Math.min(Math.max(limit, 1), 100);
  const since = input.range === "today" ? startOfTodayInVietnam() : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const conditions = [eq(trendItems.status, "published"), gte(trendItems.firstSeenAt, since)];
  if (input.type !== "saved") conditions.push(eq(trendItems.type, input.type));
  else
    conditions.push(
      sql`${trendItems.id} in (select ${savedTrends.trendId} from ${savedTrends} where ${savedTrends.userId} = ${userId})`,
    );

  return db
    .select({
      id: trendItems.id,
      type: trendItems.type,
      url: trendItems.url,
      title: trendItems.title,
      author: trendItems.author,
      coverUrl: trendItems.coverUrl,
      soundName: trendItems.soundName,
      heatScore: trendItems.heatScore,
      isPinned: trendItems.isPinned,
      firstSeenAt: trendItems.firstSeenAt,
      note: trendItems.note,
      skillId: trendItems.skillId,
      skillTitle: skills.title,
      skillSlug: skills.slug,
      saved: sql<boolean>`exists (select 1 from ${savedTrends} where ${savedTrends.trendId} = ${trendItems.id} and ${savedTrends.userId} = ${userId})`,
    })
    .from(trendItems)
    .leftJoin(skills, and(eq(skills.id, trendItems.skillId), eq(skills.status, "published"), isNull(skills.deletedAt)))
    .where(and(...conditions))
    .orderBy(desc(trendItems.isPinned), desc(trendItems.heatScore), desc(trendItems.firstSeenAt))
    .limit(take);
}

export async function listQueue(status: "pending" | "published" | "rejected") {
  return db
    .select({
      id: trendItems.id,
      type: trendItems.type,
      url: trendItems.url,
      title: trendItems.title,
      author: trendItems.author,
      coverUrl: trendItems.coverUrl,
      heatScore: trendItems.heatScore,
      isPinned: trendItems.isPinned,
      note: trendItems.note,
      source: trendItems.source,
      firstSeenAt: trendItems.firstSeenAt,
      skillId: trendItems.skillId,
      skillTitle: skills.title,
      addedByName: users.name,
    })
    .from(trendItems)
    .leftJoin(users, eq(users.id, trendItems.addedBy))
    .leftJoin(skills, eq(skills.id, trendItems.skillId))
    .where(eq(trendItems.status, status))
    .orderBy(desc(trendItems.isPinned), desc(trendItems.heatScore), desc(trendItems.firstSeenAt))
    .limit(200);
}

/** Published lessons an admin can attach to a trend as its how-to guide. */
export async function listSkillOptions() {
  return db
    .select({ id: skills.id, title: skills.title })
    .from(skills)
    .where(and(eq(skills.status, "published"), isNull(skills.deletedAt)))
    .orderBy(skills.title)
    .limit(200);
}

export async function setTrendSkill(actor: { id: string }, id: string, skillId: string | null) {
  const [trend] = await db.select({ id: trendItems.id }).from(trendItems).where(eq(trendItems.id, id)).limit(1);
  if (!trend) throw new AppError("NOT_FOUND");

  if (skillId) {
    const [skill] = await db
      .select({ id: skills.id })
      .from(skills)
      .where(and(eq(skills.id, skillId), eq(skills.status, "published"), isNull(skills.deletedAt)))
      .limit(1);
    if (!skill)
      throw new AppError("VALIDATION_ERROR", "Bài học không tồn tại hoặc chưa đăng.", {
        skillId: "Chọn một bài học đã đăng.",
      });
  }

  await db.update(trendItems).set({ skillId, updatedAt: new Date() }).where(eq(trendItems.id, id));
  await writeAudit({
    actorId: actor.id,
    action: skillId ? "trend.skill_linked" : "trend.skill_unlinked",
    targetType: "trend",
    targetId: id,
  });
  await emit("trend.updated", { id });
  return { id, skillId };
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

/**
 * Admin-triggered scan. For each enabled source: record a run, upsert items by URL,
 * store a snapshot, and recompute heat from the previous snapshot.
 * Items from automatic sources start as pending for admin review.
 */
export async function runScan(now: Date = new Date()) {
  const autoPublish = await getBooleanSetting(SETTING_KEYS.trendAutoPublish);

  const scanSource = async (source: TrendSource) => {
    const [run] = await db
      .insert(trendRuns)
      .values({ source: source.name, startedAt: now })
      .returning({ id: trendRuns.id });
    const publishedTitles: string[] = [];
    try {
      const items = await source.fetch();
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
                source: source.name,
                url: item.url,
                title: item.title,
                author: item.author,
                coverUrl: item.coverUrl,
                soundName: item.soundName,
                viewCount: item.viewCount,
                useCount: item.useCount,
                firstSeenAt: now,
                status: autoPublish ? ("published" as const) : ("pending" as const),
                publishedAt: autoPublish ? now : null,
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
        const hoursBetween = previous ? (now.getTime() - previous.capturedAt.getTime()) / 3_600_000 : 0;
        const firstSeen = existing?.firstSeenAt ?? now;
        const score = heatScore({
          previousViews: previous?.viewCount ?? previous?.useCount ?? null,
          currentViews: item.viewCount ?? item.useCount,
          hoursBetween,
          hoursSinceFirstSeen: (now.getTime() - firstSeen.getTime()) / 3_600_000,
        });
        snapshots.push({ trendId, viewCount: item.viewCount, useCount: item.useCount, capturedAt: now });
        updates.push({
          trendId,
          values: existing
            ? {
                viewCount: item.viewCount,
                useCount: item.useCount,
                title: item.title || existing.title,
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

      const created = inserted.length;
      const insertedUrls = new Set(inserted.map((row) => row.url));
      for (const item of items) {
        if (autoPublish && insertedUrls.has(item.url)) publishedTitles.push(item.title);
      }
      await db
        .update(trendRuns)
        .set({ ok: true, finishedAt: new Date(), foundCount: items.length, newCount: created })
        .where(eq(trendRuns.id, run.id));
      return { result: { source: source.name, ok: true, found: items.length, created }, publishedTitles };
    } catch (error) {
      await db
        .update(trendRuns)
        .set({
          ok: false,
          finishedAt: new Date(),
          error: error instanceof Error ? error.message.slice(0, 500) : "unknown",
        })
        .where(eq(trendRuns.id, run.id));
      return { result: { source: source.name, ok: false, found: 0, created: 0 }, publishedTitles };
    }
  };

  const outcomes = await Promise.all(TREND_SOURCES.map(scanSource));
  const results = outcomes.map((outcome) => outcome.result);
  const autoPublishedTitles = outcomes.flatMap((outcome) => outcome.publishedTitles);

  if (results.length > 0) await emit("trend.updated", {});
  if (autoPublishedTitles.length > 0) {
    await notifyActiveMembers({
      type: "trend.published",
      title: "Trend mới hôm nay",
      body:
        autoPublishedTitles.length === 1
          ? autoPublishedTitles[0] || "Có trend mới được cập nhật"
          : `${autoPublishedTitles.length} trend mới vừa được cập nhật`,
      link: "/trend",
    });
  }
  return results;
}

export async function listRecentRuns(limit = 20) {
  return db.select().from(trendRuns).orderBy(desc(trendRuns.startedAt)).limit(limit);
}

/** Admin status card: which automatic sources exist and how their latest scans went. */
export async function getScanStatus() {
  return {
    sources: TREND_SOURCES.map((source) => source.name),
    runs: await listRecentRuns(8),
  };
}
