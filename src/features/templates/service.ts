import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { capcutChannels, capcutTemplates, users } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { notifyAdmins, notifyUsers } from "@/lib/notify";
import { consumeRateLimit } from "@/lib/rate-limit";
import { emit } from "@/lib/realtime";
import { fetchTemplate, resolveTemplateId } from "@/lib/capcut";
import { hasTeamTag, parseCapcutLink, TEAM_TAG } from "@/lib/capcut-links";
import type { CapcutTemplatePage } from "@/lib/capcut-page";
import type { RefreshResult, SubmitResult, SubmitStatus } from "./schemas";

const MINUTE_MS = 60_000;
const OWN_COOLDOWN_MS = 15 * MINUTE_MS;
const TEAM_COOLDOWN_MS = 60 * MINUTE_MS;
const REFRESH_BATCH = 6;
const SUBMIT_CALLS_PER_HOUR = 60;

/** Members who take part in totals and the ranking. */
const activeUser = and(isNull(users.deletedAt), eq(users.status, "active"), sql`${users.banned} is not true`);
const countedTemplates = sql<number>`count(*) filter (where ${capcutTemplates.status} = 'ok')`.mapWith(Number);
const countedUsage =
  sql<number>`coalesce(sum(${capcutTemplates.usageCount}) filter (where ${capcutTemplates.status} = 'ok'), 0)`.mapWith(
    Number,
  );

const templateColumns = {
  id: capcutTemplates.id,
  templateId: capcutTemplates.templateId,
  title: capcutTemplates.title,
  coverUrl: capcutTemplates.coverUrl,
  usageCount: capcutTemplates.usageCount,
  likeCount: capcutTemplates.likeCount,
  status: capcutTemplates.status,
  syncedAt: capcutTemplates.syncedAt,
  createdAt: capcutTemplates.createdAt,
};

async function findChannel(userId: string) {
  const [channel] = await db.select().from(capcutChannels).where(eq(capcutChannels.userId, userId)).limit(1);
  return channel ?? null;
}

/* ---------- Creator ---------- */

export async function getMyTemplates(userId: string) {
  const channel = await findChannel(userId);
  if (!channel) return { channel: null, templates: [], totals: { templates: 0, usage: 0 } };
  const templates = await db
    .select(templateColumns)
    .from(capcutTemplates)
    .where(eq(capcutTemplates.channelId, channel.id))
    // Newest submission first (docs/01-scope.md §12.2); the ranking keeps its usage order.
    .orderBy(desc(capcutTemplates.createdAt), desc(capcutTemplates.id));
  const counted = channel.confirmedAt ? templates.filter((template) => template.status === "ok") : [];
  return {
    channel: { name: channel.name, avatarUrl: channel.avatarUrl, confirmed: channel.confirmedAt !== null },
    templates,
    totals: {
      templates: counted.length,
      usage: counted.reduce((sum, template) => sum + template.usageCount, 0),
    },
  };
}

type Owner = { id: string; name: string };

/**
 * Finds the member's channel or binds it from this template. When an admin adds templates for
 * the member (`confirmer`), the new channel is confirmed at once (docs/01-scope.md §12.3).
 */
async function ensureChannel(actor: Owner, author: CapcutTemplatePage["author"], confirmer?: SessionUser) {
  const existing = await findChannel(actor.id);
  if (existing) return existing;
  const [created] = await db
    .insert(capcutChannels)
    .values({
      userId: actor.id,
      secUid: author.secUid,
      name: author.name,
      avatarUrl: author.avatarUrl,
      ...(confirmer ? { confirmedAt: new Date(), confirmedBy: confirmer.id } : {}),
    })
    .onConflictDoNothing()
    .returning();
  // No row: either another tab just bound this member, or another member already holds the channel.
  if (!created) return findChannel(actor.id);
  if (confirmer) return created;
  await notifyAdmins({
    type: "template",
    title: "Có kênh CapCut chờ xác nhận",
    body: `${actor.name} gửi mẫu từ kênh ${author.name}.`,
    link: "/admin/templates",
    exceptUserId: actor.id,
  });
  return created;
}

type ReadLink = { link: string } & (
  { page: CapcutTemplatePage } | { page: null; status: SubmitStatus; message: string }
);

/** Network part only, so links of one call can be read in parallel. */
async function readLink(link: string): Promise<ReadLink> {
  const parsed = parseCapcutLink(link);
  if (!parsed) return { link, page: null, status: "invalid_link", message: "Đây không phải link mẫu CapCut." };
  try {
    const templateId = await resolveTemplateId(parsed);
    if (!templateId) {
      return { link, page: null, status: "not_found", message: "Link này không dẫn tới mẫu nào." };
    }
    const page = await fetchTemplate(templateId);
    if (page) return { link, page };
    return {
      link,
      page: null,
      status: "not_found",
      message: "Mẫu không tồn tại, đã bị xóa hoặc chưa công khai.",
    };
  } catch (error) {
    console.warn("[templates] could not read link", error);
    return {
      link,
      page: null,
      status: "failed",
      message: "Chưa đọc được mẫu này từ CapCut. Hãy gửi lại sau ít phút.",
    };
  }
}

async function saveTemplate(
  actor: Owner,
  link: string,
  page: CapcutTemplatePage,
  confirmer?: SessionUser,
): Promise<SubmitResult> {
  const result = (status: SubmitStatus, message: string): SubmitResult => ({
    link,
    status,
    title: page.title,
    message,
  });
  if (!hasTeamTag(page.title, page.description)) {
    return result("missing_tag", `Mẫu chưa có ${TEAM_TAG}. Hãy thêm hashtag trên CapCut rồi gửi lại.`);
  }

  const channel = await ensureChannel(actor, page.author, confirmer);
  if (!channel) {
    return result(
      "channel_taken",
      confirmer
        ? `Kênh ${page.author.name} đã gắn với thành viên khác.`
        : `Kênh ${page.author.name} đã gắn với thành viên khác. Hãy báo quản trị viên.`,
    );
  }
  if (channel.secUid !== page.author.secUid) {
    return result(
      "wrong_channel",
      `Mẫu này của kênh ${page.author.name}, không phải kênh ${channel.name} của ${confirmer ? actor.name : "bạn"}.`,
    );
  }

  const inserted = await db
    .insert(capcutTemplates)
    .values({
      channelId: channel.id,
      templateId: page.templateId,
      title: page.title,
      coverUrl: page.coverUrl,
      usageCount: page.usageCount,
      likeCount: page.likeCount,
      publishedAt: page.publishedAt,
    })
    .onConflictDoNothing()
    .returning({ id: capcutTemplates.id });
  if (inserted.length === 0) return result("duplicate", "Mẫu này đã có trong danh sách.");
  return result("added", channel.confirmedAt ? "Đã thêm vào danh sách." : "Đã thêm, chờ quản trị viên xác nhận kênh.");
}

export async function submitTemplates(actor: SessionUser, links: string[]): Promise<SubmitResult[]> {
  if (!consumeRateLimit(`template-submit:${actor.id}`, SUBMIT_CALLS_PER_HOUR, 60 * MINUTE_MS).allowed) {
    throw new AppError("RATE_LIMITED", "Bạn đã gửi quá nhiều link. Hãy thử lại sau một giờ.");
  }
  const pages = await Promise.all(links.map(readLink));
  // Saved one by one in pasted order: the first valid link decides the member's channel.
  const results: SubmitResult[] = [];
  for (const item of pages) {
    if (item.page) results.push(await saveTemplate(actor, item.link, item.page));
    else results.push({ link: item.link, status: item.status, title: null, message: item.message });
  }
  if (results.some((item) => item.status === "added")) await emit("template.updated", {});
  return results;
}

/** Admin pastes links for a member (docs/01-scope.md §12.3). Same checks as the member's own paste box. */
export async function submitTemplatesForMember(
  actor: SessionUser,
  userId: string,
  links: string[],
): Promise<SubmitResult[]> {
  const [member] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.id, userId), activeUser))
    .limit(1);
  if (!member) throw new AppError("NOT_FOUND", "Thành viên không còn hoạt động.");
  if (!consumeRateLimit(`template-submit-admin:${actor.id}`, SUBMIT_CALLS_PER_HOUR * 3, 60 * MINUTE_MS).allowed) {
    throw new AppError("RATE_LIMITED", "Bạn đã gửi quá nhiều link. Hãy thử lại sau một giờ.");
  }
  const pages = await Promise.all(links.map(readLink));
  const results: SubmitResult[] = [];
  for (const item of pages) {
    if (item.page) results.push(await saveTemplate(member, item.link, item.page, actor));
    else results.push({ link: item.link, status: item.status, title: null, message: item.message });
  }
  const added = results.filter((item) => item.status === "added");
  if (added.length > 0) {
    await writeAudit({
      actorId: actor.id,
      action: "template.added_by_admin",
      targetType: "user",
      targetId: member.id,
      meta: { count: added.length },
    });
    await notifyUsers([member.id], {
      type: "template",
      title: "Quản trị viên đã thêm mẫu cho bạn",
      body: `${added.length} mẫu mới đã vào danh sách mẫu của bạn.`,
      link: "/templates",
      exceptUserId: actor.id,
    });
    await emit("template.updated", {});
  }
  return results;
}

/** Active members for the admin "Thêm mẫu hộ" picker. */
export async function listMembersForTemplates() {
  return db
    .select({ id: users.id, name: users.name, username: users.username, channelName: capcutChannels.name })
    .from(users)
    .leftJoin(capcutChannels, eq(capcutChannels.userId, users.id))
    .where(activeUser)
    .orderBy(asc(users.name));
}

export async function removeMyTemplate(actor: SessionUser, id: string) {
  const channel = await findChannel(actor.id);
  if (!channel) throw new AppError("NOT_FOUND");
  const removed = await db
    .delete(capcutTemplates)
    .where(and(eq(capcutTemplates.id, id), eq(capcutTemplates.channelId, channel.id)))
    .returning({ id: capcutTemplates.id });
  if (removed.length === 0) throw new AppError("NOT_FOUND");
  // An unconfirmed channel with nothing left was a wrong first link: free it so the member can start over.
  await db
    .delete(capcutChannels)
    .where(
      and(
        eq(capcutChannels.id, channel.id),
        isNull(capcutChannels.confirmedAt),
        sql`not exists (select 1 from ${capcutTemplates} where ${capcutTemplates.channelId} = ${channel.id})`,
      ),
    );
  await emit("template.updated", {});
  return { id };
}

/* ---------- Refresh ---------- */

async function refreshOne(row: { id: string; templateId: string }): Promise<boolean> {
  try {
    const page = await fetchTemplate(row.templateId);
    if (!page) {
      await db
        .update(capcutTemplates)
        .set({ status: "unavailable", syncedAt: new Date() })
        .where(eq(capcutTemplates.id, row.id));
      return true;
    }
    await db
      .update(capcutTemplates)
      .set({
        title: page.title,
        coverUrl: page.coverUrl,
        usageCount: page.usageCount,
        likeCount: page.likeCount,
        status: hasTeamTag(page.title, page.description) ? "ok" : "missing_tag",
        syncedAt: new Date(),
      })
      .where(eq(capcutTemplates.id, row.id));
    return true;
  } catch (error) {
    // Keep the previous numbers: a network problem says nothing about the template.
    console.warn(`[templates] refresh ${row.templateId} failed`, error);
    return false;
  }
}

/** Claims a small batch first, so a stopped run continues and two open tabs do not repeat work. */
async function refreshBatch(scope: ReturnType<typeof and>, cooldownMs: number): Promise<RefreshResult> {
  const due = and(scope, lt(capcutTemplates.syncAttemptedAt, new Date(Date.now() - cooldownMs)));
  const batch = await db
    .update(capcutTemplates)
    .set({ syncAttemptedAt: new Date() })
    .where(
      inArray(
        capcutTemplates.id,
        db
          .select({ id: capcutTemplates.id })
          .from(capcutTemplates)
          .innerJoin(capcutChannels, eq(capcutChannels.id, capcutTemplates.channelId))
          .innerJoin(users, eq(users.id, capcutChannels.userId))
          .where(due)
          .orderBy(asc(capcutTemplates.syncAttemptedAt))
          .limit(REFRESH_BATCH)
          .for("update", { of: capcutTemplates, skipLocked: true }),
      ),
    )
    .returning({ id: capcutTemplates.id, templateId: capcutTemplates.templateId });

  const outcomes = await Promise.all(batch.map(refreshOne));
  const failed = outcomes.filter((ok) => !ok).length;

  const [left] = await db
    .select({ value: count() })
    .from(capcutTemplates)
    .innerJoin(capcutChannels, eq(capcutChannels.id, capcutTemplates.channelId))
    .innerJoin(users, eq(users.id, capcutChannels.userId))
    .where(due);
  // Other screens refetch once at the end instead of after every batch.
  if (batch.length > 0 && (left.value === 0 || failed === batch.length)) await emit("template.updated", {});
  return { processed: batch.length, failed, remaining: left.value };
}

export function refreshMyTemplates(userId: string) {
  return refreshBatch(and(eq(capcutChannels.userId, userId)), OWN_COOLDOWN_MS);
}

export function refreshTeamTemplates() {
  return refreshBatch(and(activeUser, isNotNull(capcutChannels.confirmedAt)), TEAM_COOLDOWN_MS);
}

/* ---------- Ranking ---------- */

/** Safe for every member: name, photo and totals only. */
export async function getRanking() {
  return db
    .select({
      userId: users.id,
      name: users.name,
      image: users.image,
      templates: countedTemplates,
      usage: countedUsage,
    })
    .from(capcutChannels)
    .innerJoin(users, eq(users.id, capcutChannels.userId))
    .innerJoin(capcutTemplates, eq(capcutTemplates.channelId, capcutChannels.id))
    .where(and(activeUser, isNotNull(capcutChannels.confirmedAt)))
    .groupBy(users.id)
    .having(sql`${countedTemplates} > 0`)
    .orderBy(desc(countedUsage), desc(countedTemplates), asc(users.name));
}

/* ---------- Admin ---------- */

export async function listChannelsForAdmin() {
  return db
    .select({
      userId: users.id,
      memberName: users.name,
      memberImage: users.image,
      username: users.username,
      capcutId: users.capcutId,
      isActive: sql<boolean>`(${activeUser})`,
      channelName: capcutChannels.name,
      confirmedAt: capcutChannels.confirmedAt,
      createdAt: capcutChannels.createdAt,
      submitted: count(capcutTemplates.id),
      templates: countedTemplates,
      usage: countedUsage,
      oldestSyncAt: sql<Date | null>`min(${capcutTemplates.syncedAt})`.mapWith(capcutTemplates.syncedAt),
    })
    .from(capcutChannels)
    .innerJoin(users, eq(users.id, capcutChannels.userId))
    .leftJoin(capcutTemplates, eq(capcutTemplates.channelId, capcutChannels.id))
    .groupBy(users.id, capcutChannels.id)
    .orderBy(sql`${capcutChannels.confirmedAt} is not null`, desc(countedUsage), asc(users.name));
}

export async function listMemberTemplates(userId: string) {
  return (await getMyTemplates(userId)).templates;
}

export async function confirmChannel(actor: SessionUser, userId: string) {
  const [channel] = await db
    .update(capcutChannels)
    .set({ confirmedAt: new Date(), confirmedBy: actor.id })
    .where(and(eq(capcutChannels.userId, userId), isNull(capcutChannels.confirmedAt)))
    .returning({ name: capcutChannels.name });
  if (!channel) throw new AppError("NOT_FOUND", "Kênh không còn chờ xác nhận.");
  await writeAudit({
    actorId: actor.id,
    action: "template.channel_confirmed",
    targetType: "user",
    targetId: userId,
    meta: { channel: channel.name },
  });
  await notifyUsers([userId], {
    type: "template",
    title: "Kênh CapCut đã được xác nhận",
    body: `Mẫu của kênh ${channel.name} đã được tính vào tổng và bảng xếp hạng.`,
    link: "/templates",
    exceptUserId: actor.id,
  });
  await emit("template.updated", {});
  return { userId };
}

/** Rejects a waiting channel or unbinds a wrong one. Its templates go with it (cascade). */
export async function removeChannel(actor: SessionUser, userId: string) {
  const [channel] = await db
    .delete(capcutChannels)
    .where(eq(capcutChannels.userId, userId))
    .returning({ name: capcutChannels.name, secUid: capcutChannels.secUid });
  if (!channel) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: "template.channel_removed",
    targetType: "user",
    targetId: userId,
    meta: { channel: channel.name, secUid: channel.secUid },
  });
  await notifyUsers([userId], {
    type: "template",
    title: "Kênh CapCut đã bị gỡ",
    body: `Quản trị viên đã gỡ kênh ${channel.name}. Hãy gửi lại link mẫu từ đúng kênh của bạn.`,
    link: "/templates",
    exceptUserId: actor.id,
  });
  await emit("template.updated", {});
  return { userId };
}

export async function removeTemplateAsAdmin(actor: SessionUser, id: string) {
  const [template] = await db
    .delete(capcutTemplates)
    .where(eq(capcutTemplates.id, id))
    .returning({ title: capcutTemplates.title, templateId: capcutTemplates.templateId });
  if (!template) throw new AppError("NOT_FOUND");
  await writeAudit({
    actorId: actor.id,
    action: "template.removed",
    targetType: "template",
    targetId: id,
    meta: { title: template.title, templateId: template.templateId },
  });
  await emit("template.updated", {});
  return { id };
}
