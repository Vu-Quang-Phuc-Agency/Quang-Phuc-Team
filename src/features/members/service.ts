import "server-only";
import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { fromZonedTime } from "date-fns-tz";
import { db } from "@/db";
import {
  accounts,
  auditLogs,
  downloads,
  files,
  learningProgress,
  levels,
  sessions,
  skills,
  tiktokChannels,
  users,
} from "@/db/schema";
import { auth, toSyntheticEmail, type SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { APP_TIME_ZONE } from "@/lib/format";
import { computeLevelStatus, computeTeamLevelSummaries } from "@/lib/levels";
import { generateTempPassword, hashPassword } from "@/lib/password";
import { emit } from "@/lib/realtime";
import { channelProfileValues, fetchTikTokProfile } from "@/lib/tiktok-profile";
import type { UserRole, UserStatus } from "@/db/schema";
import { createMemberSchema, type LIST_FILTERS, type MEMBER_SORTS } from "./schemas";

const channelColumns = {
  id: tiktokChannels.id,
  username: tiktokChannels.username,
  url: tiktokChannels.url,
  displayName: tiktokChannels.displayName,
  avatarUrl: tiktokChannels.avatarUrl,
  bio: tiktokChannels.bio,
  isVerified: tiktokChannels.isVerified,
  followerCount: tiktokChannels.followerCount,
  followingCount: tiktokChannels.followingCount,
  likeCount: tiktokChannels.likeCount,
  videoCount: tiktokChannels.videoCount,
  profileSyncedAt: tiktokChannels.profileSyncedAt,
};

type Target = { id: string; role: UserRole };

/** A member counts as online if they made a request in the last 2 minutes. */
const ONLINE_WINDOW_MS = 2 * 60_000;

/** 🔒 Who can act on whom (docs/01-scope.md §3). Self-actions are checked by callers. */
function assertCanManage(actor: SessionUser, target: Target) {
  if (target.id === actor.id) return;
  if (target.role === "owner") throw new AppError("FORBIDDEN", "Không thể thay đổi tài khoản chủ team.");
  if (target.role === "admin" && actor.role !== "owner") {
    throw new AppError("FORBIDDEN", "Chỉ chủ team mới quản lý được quản trị viên.");
  }
}

/** 🔒 Lock / delete (docs/01-scope.md M2): like assertCanManage, but an owner may also act on another owner. */
function assertCanRemove(actor: SessionUser, target: Target) {
  if (target.role === "owner" && actor.role === "owner") return;
  assertCanManage(actor, target);
}

async function loadMember(id: string) {
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      phone: users.phone,
      contactEmail: users.contactEmail,
      facebookUrl: users.facebookUrl,
      capcutId: users.capcutId,
      image: users.image,
      role: users.role,
      status: users.status,
      banned: users.banned,
      banReason: users.banReason,
      adminNote: users.adminNote,
      joinedAt: users.joinedAt,
      lastSeenAt: users.lastSeenAt,
      mustChangePassword: users.mustChangePassword,
      mustCompleteProfile: users.mustCompleteProfile,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(and(eq(users.id, id), isNull(users.deletedAt)))
    .limit(1);
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

function normalizeOptionalText(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value.trim() === "" ? null : value.trim();
}

export async function createMemberRecord(input: {
  username: string;
  name?: string;
  phone?: string;
  contactEmail?: string;
  facebookUrl?: string;
  capcutId?: string;
  role: "member" | "admin";
  actorId: string | null;
}) {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, input.username)).limit(1);
  if (existing) {
    throw new AppError("CONFLICT", "Tên đăng nhập này đã tồn tại.", {
      username: "Tên đăng nhập này đã được dùng.",
    });
  }

  const tempPassword = generateTempPassword();
  const ctx = await auth.$context;
  const created = await ctx.internalAdapter.createUser(
    {
      name: input.name?.trim() || input.username,
      email: toSyntheticEmail(input.username),
      emailVerified: true,
      username: input.username,
      displayUsername: input.username,
      role: input.role,
      phone: normalizeOptionalText(input.phone) ?? null,
      contactEmail: normalizeOptionalText(input.contactEmail) ?? null,
      facebookUrl: normalizeOptionalText(input.facebookUrl) ?? null,
      capcutId: normalizeOptionalText(input.capcutId) ?? null,
      status: "active",
      mustChangePassword: true,
      mustCompleteProfile: true,
    },
    { method: "admin" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: created.id,
    providerId: "credential",
    accountId: created.id,
    password: await hashPassword(tempPassword),
  });

  await writeAudit({
    actorId: input.actorId,
    action: "member.created",
    targetType: "user",
    targetId: created.id,
    meta: { username: input.username, role: input.role },
  });
  await emit("member.created", { id: created.id });
  return { id: created.id, username: input.username, tempPassword };
}

export type BulkCreatedMember = {
  id: string;
  username: string;
  name: string;
  tempPassword: string;
};

export type BulkCreateFailure = { username: string; message: string };

/** Creates members one by one so a bad line never blocks the rest of the list. */
export async function createMembersFromList(input: {
  rows: { username: string; name?: string; phone?: string }[];
  actorId: string;
}) {
  const created: BulkCreatedMember[] = [];
  const failed: BulkCreateFailure[] = [];

  for (const row of input.rows) {
    const parsed = createMemberSchema.safeParse({
      username: row.username,
      name: row.name || undefined,
      phone: row.phone || undefined,
      role: "member",
    });
    if (!parsed.success) {
      failed.push({
        username: row.username,
        message: parsed.error.issues[0]?.message ?? "Thông tin không hợp lệ.",
      });
      continue;
    }

    try {
      const result = await createMemberRecord({ ...parsed.data, actorId: input.actorId });
      created.push({
        id: result.id,
        username: result.username,
        name: parsed.data.name?.trim() || result.username,
        tempPassword: result.tempPassword,
      });
    } catch (error) {
      if (error instanceof AppError) {
        failed.push({ username: parsed.data.username, message: error.message });
      } else if (typeof error === "object" && error !== null && (error as { code?: string }).code === "23505") {
        failed.push({ username: parsed.data.username, message: "Tên đăng nhập này đã tồn tại." });
      } else {
        console.error("[members] bulk create failed", error);
        failed.push({ username: parsed.data.username, message: "Không tạo được tài khoản." });
      }
    }
  }

  return { created, failed };
}

export type MemberListCounts = {
  total: number;
  active: number;
  paused: number;
  left: number;
  banned: number;
  online: number;
};

export async function listMemberRows(input: {
  q?: string;
  filter: (typeof LIST_FILTERS)[number];
  sort: (typeof MEMBER_SORTS)[number];
}) {
  const conditions = [isNull(users.deletedAt)];
  if (input.q) {
    const pattern = `%${input.q.replace(/[%_\\]/g, "\\$&")}%`;
    conditions.push(
      or(
        ilike(users.name, pattern),
        ilike(users.username, pattern),
        ilike(users.phone, pattern),
        ilike(users.contactEmail, pattern),
        ilike(users.facebookUrl, pattern),
        ilike(users.capcutId, pattern),
      )!,
    );
  }
  if (input.filter === "banned") conditions.push(eq(users.banned, true));
  else if (input.filter === "active") conditions.push(sql`coalesce(${users.banned}, false) = false`);

  const now = Date.now();
  const onlineSince = new Date(now - ONLINE_WINDOW_MS);

  const [rows, [countsRow]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        image: users.image,
        role: users.role,
        status: users.status,
        banned: users.banned,
        joinedAt: users.joinedAt,
        lastSeenAt: users.lastSeenAt,
        mustCompleteProfile: users.mustCompleteProfile,
      })
      .from(users)
      .where(and(...conditions))
      .orderBy(users.name, users.createdAt),
    db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where coalesce(${users.banned}, false) = false)::int`,
        paused: sql<number>`count(*) filter (where ${users.status} = 'paused')::int`,
        left: sql<number>`count(*) filter (where ${users.status} = 'left')::int`,
        banned: sql<number>`count(*) filter (where ${users.banned} = true)::int`,
        online: sql<number>`count(*) filter (where ${users.lastSeenAt} >= ${onlineSince})::int`,
      })
      .from(users)
      .where(isNull(users.deletedAt)),
  ]);

  const counts: MemberListCounts = countsRow ?? { total: 0, active: 0, paused: 0, left: 0, banned: 0, online: 0 };
  const levelSummaries = await computeTeamLevelSummaries(rows.map((row) => row.id));

  const members = rows.map((row) => ({
    ...row,
    isOnline: row.lastSeenAt ? now - new Date(row.lastSeenAt).getTime() < ONLINE_WINDOW_MS : false,
    level: levelSummaries.get(row.id) ?? null,
  }));

  const byName = (a: (typeof members)[number], b: (typeof members)[number]) => a.name.localeCompare(b.name, "vi");
  members.sort((a, b) => {
    switch (input.sort) {
      case "newest":
        return new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime() || byName(a, b);
      case "online":
        return Number(b.isOnline) - Number(a.isOnline) || byName(a, b);
      case "level":
        return (
          (b.level?.currentLevelNumber ?? 0) - (a.level?.currentLevelNumber ?? 0) ||
          (b.level?.requiredDone ?? 0) - (a.level?.requiredDone ?? 0) ||
          byName(a, b)
        );
      default:
        return byName(a, b);
    }
  });

  return { members, counts };
}

export async function getMemberDetail(id: string) {
  const member = await loadMember(id);

  const [
    channels,
    levelStatus,
    recentCompleted,
    [learningStats],
    recentDownloads,
    [downloadStats],
    [publishedRow],
    history,
  ] = await Promise.all([
    db.query.tiktokChannels.findMany({
      where: (c, { eq: eqOp }) => eqOp(c.userId, id),
      orderBy: (c, { asc }) => [asc(c.createdAt)],
    }),
    computeLevelStatus(id),
    db
      .select({
        id: skills.id,
        slug: skills.slug,
        title: skills.title,
        completedAt: learningProgress.completedAt,
        levelNumber: levels.number,
      })
      .from(learningProgress)
      .innerJoin(skills, eq(skills.id, learningProgress.skillId))
      .leftJoin(levels, eq(levels.id, skills.levelId))
      .where(
        and(
          eq(learningProgress.userId, id),
          eq(learningProgress.status, "completed"),
          eq(skills.status, "published"),
          isNull(skills.deletedAt),
        ),
      )
      .orderBy(desc(learningProgress.completedAt))
      .limit(8),
    db
      .select({
        completed: sql<number>`count(*) filter (where ${learningProgress.status} = 'completed')::int`,
        saved: sql<number>`count(*) filter (where ${learningProgress.status} = 'saved')::int`,
      })
      .from(learningProgress)
      .innerJoin(skills, eq(skills.id, learningProgress.skillId))
      .where(and(eq(learningProgress.userId, id), eq(skills.status, "published"), isNull(skills.deletedAt))),
    db
      .select({
        id: downloads.id,
        kind: downloads.kind,
        title: downloads.title,
        author: downloads.author,
        status: downloads.status,
        createdAt: downloads.createdAt,
      })
      .from(downloads)
      .where(eq(downloads.userId, id))
      .orderBy(desc(downloads.createdAt))
      .limit(10),
    db
      .select({
        total: sql<number>`count(*)::int`,
        ok: sql<number>`count(*) filter (where ${downloads.status} = 'ok')::int`,
      })
      .from(downloads)
      .where(eq(downloads.userId, id)),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(skills)
      .where(and(eq(skills.status, "published"), isNull(skills.deletedAt))),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        createdAt: auditLogs.createdAt,
        actorName: users.name,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .where(and(eq(auditLogs.targetType, "user"), eq(auditLogs.targetId, id)))
      .orderBy(desc(auditLogs.createdAt))
      .limit(20),
  ]);

  const isOnline = member.lastSeenAt ? Date.now() - new Date(member.lastSeenAt).getTime() < ONLINE_WINDOW_MS : false;

  return {
    member: { ...member, isOnline },
    channels,
    learning: {
      levels: levelStatus.levels,
      currentLevelId: levelStatus.currentLevelId,
      stats: { ...learningStats, published: publishedRow?.total ?? 0 },
      recentCompleted,
    },
    downloads: {
      recent: recentDownloads,
      stats: { total: downloadStats?.total ?? 0, ok: downloadStats?.ok ?? 0 },
    },
    history,
  };
}

export async function updateMemberRecord(
  actor: SessionUser,
  input: {
    id: string;
    name?: string;
    phone?: string;
    contactEmail?: string;
    facebookUrl?: string;
    capcutId?: string;
    joinedAt?: string;
    status?: UserStatus;
    adminNote?: string;
    role?: "member" | "admin";
  },
) {
  const target = await loadMember(input.id);
  assertCanManage(actor, target);

  const isSelf = target.id === actor.id;
  if (isSelf && (input.status !== undefined || input.role !== undefined)) {
    throw new AppError("FORBIDDEN", "Không thể tự thay đổi trạng thái hoặc vai trò của bạn.");
  }
  if (input.role !== undefined && actor.role !== "owner") {
    throw new AppError("FORBIDDEN", "Chỉ chủ team mới đổi được vai trò.");
  }

  const patch: Partial<typeof users.$inferInsert> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.phone !== undefined) patch.phone = normalizeOptionalText(input.phone) ?? null;
  if (input.contactEmail !== undefined) patch.contactEmail = normalizeOptionalText(input.contactEmail) ?? null;
  if (input.facebookUrl !== undefined) patch.facebookUrl = normalizeOptionalText(input.facebookUrl) ?? null;
  if (input.capcutId !== undefined) patch.capcutId = normalizeOptionalText(input.capcutId) ?? null;
  if (input.joinedAt !== undefined) {
    const joinedAt = fromZonedTime(input.joinedAt, APP_TIME_ZONE);
    if (Number.isNaN(joinedAt.getTime())) {
      throw new AppError("VALIDATION_ERROR", "Ngày vào team không hợp lệ.", {
        joinedAt: "Ngày vào team không hợp lệ.",
      });
    }
    patch.joinedAt = joinedAt;
  }
  if (input.status !== undefined) patch.status = input.status;
  if (input.adminNote !== undefined) patch.adminNote = input.adminNote === "" ? null : input.adminNote;
  if (input.role !== undefined) patch.role = input.role;

  if (Object.keys(patch).length > 0) {
    await db.update(users).set(patch).where(eq(users.id, input.id));
  }
  // Paused/left members lose access immediately, not only when the current session expires.
  if (input.status !== undefined && input.status !== "active") {
    await db.delete(sessions).where(eq(sessions.userId, input.id));
  }
  await writeAudit({
    actorId: actor.id,
    action: "member.updated",
    targetType: "user",
    targetId: input.id,
    meta: { fields: Object.keys(patch) },
  });
  await emit("member.updated", { id: input.id });
  return { id: input.id };
}

export async function setMemberBannedRecord(actor: SessionUser, id: string, banned: boolean) {
  if (id === actor.id) throw new AppError("FORBIDDEN", "Không thể tự khóa tài khoản của bạn.");
  const target = await loadMember(id);
  assertCanRemove(actor, target);

  await db
    .update(users)
    .set({ banned, banReason: banned ? "Khóa bởi quản trị viên" : null, banExpires: null })
    .where(eq(users.id, id));
  if (banned) await db.delete(sessions).where(eq(sessions.userId, id));

  await writeAudit({
    actorId: actor.id,
    action: banned ? "member.banned" : "member.unbanned",
    targetType: "user",
    targetId: id,
  });
  await emit("member.updated", { id });
  return { id, banned };
}

/**
 * Hard delete (docs/01-scope.md M2): personal rows cascade, authored content keeps the row with a null author.
 * The audit entry keeps the name and username because the user row is gone afterwards.
 */
export async function deleteMemberRecord(actor: SessionUser, id: string) {
  if (id === actor.id) throw new AppError("FORBIDDEN", "Không thể tự xóa tài khoản của bạn.");
  const target = await loadMember(id);
  assertCanRemove(actor, target);

  await db.delete(users).where(eq(users.id, id));

  await writeAudit({
    actorId: actor.id,
    action: "member.deleted",
    targetType: "user",
    targetId: id,
    meta: { username: target.username, name: target.name, role: target.role },
  });
  await emit("member.updated", { id });
  return { id };
}

export async function resetMemberPasswordRecord(actor: SessionUser, id: string) {
  if (id === actor.id) {
    throw new AppError("FORBIDDEN", "Hãy dùng mục Đổi mật khẩu để đổi mật khẩu của bạn.");
  }
  const target = await loadMember(id);
  assertCanManage(actor, target);

  const tempPassword = generateTempPassword();
  const hash = await hashPassword(tempPassword);
  await db
    .update(accounts)
    .set({ password: hash })
    .where(and(eq(accounts.userId, id), eq(accounts.providerId, "credential")));
  await db.update(users).set({ mustChangePassword: true }).where(eq(users.id, id));
  await db.delete(sessions).where(eq(sessions.userId, id));

  await writeAudit({
    actorId: actor.id,
    action: "member.password_reset",
    targetType: "user",
    targetId: id,
  });
  await emit("member.updated", { id });
  return { id: target.id, username: target.username ?? "", tempPassword };
}

export async function addMemberChannelRecord(actor: SessionUser, input: { userId: string; username: string }) {
  const target = await loadMember(input.userId);
  assertCanManage(actor, target);

  const handle = input.username.replace(/^@/, "");
  const [existing] = await db
    .select({ id: tiktokChannels.id })
    .from(tiktokChannels)
    .where(and(eq(tiktokChannels.userId, input.userId), eq(tiktokChannels.username, handle)))
    .limit(1);
  if (existing) throw new AppError("CONFLICT", "Kênh này đã có trong danh sách của thành viên.");

  const profile = await fetchTikTokProfile(handle).catch(() => null);
  const [row] = await db
    .insert(tiktokChannels)
    .values({
      userId: input.userId,
      username: handle,
      url: `https://www.tiktok.com/@${handle}`,
      ...(profile ? channelProfileValues(profile) : {}),
    })
    .returning(channelColumns);

  await writeAudit({
    actorId: actor.id,
    action: "member.channel_added",
    targetType: "user",
    targetId: input.userId,
    meta: { username: handle, profileSynced: profile !== null },
  });
  await emit("member.updated", { id: input.userId });
  return { ...row, profileSynced: profile !== null };
}

export async function syncMemberChannelRecord(actor: SessionUser, input: { userId: string; channelId: string }) {
  const target = await loadMember(input.userId);
  assertCanManage(actor, target);

  const [channel] = await db
    .select({ id: tiktokChannels.id, username: tiktokChannels.username })
    .from(tiktokChannels)
    .where(and(eq(tiktokChannels.id, input.channelId), eq(tiktokChannels.userId, input.userId)))
    .limit(1);
  if (!channel) throw new AppError("NOT_FOUND");

  const profile = await fetchTikTokProfile(channel.username).catch(() => null);
  if (!profile) throw new AppError("UPSTREAM_ERROR", "Không lấy được thông tin kênh TikTok. Hãy thử lại.");

  const [row] = await db
    .update(tiktokChannels)
    .set(channelProfileValues(profile))
    .where(eq(tiktokChannels.id, channel.id))
    .returning(channelColumns);

  await writeAudit({
    actorId: actor.id,
    action: "member.channel_synced",
    targetType: "user",
    targetId: input.userId,
    meta: { username: channel.username },
  });
  await emit("member.updated", { id: input.userId });
  return row;
}

export async function removeMemberChannelRecord(actor: SessionUser, input: { userId: string; channelId: string }) {
  const target = await loadMember(input.userId);
  assertCanManage(actor, target);

  const removed = await db
    .delete(tiktokChannels)
    .where(and(eq(tiktokChannels.id, input.channelId), eq(tiktokChannels.userId, input.userId)))
    .returning({ username: tiktokChannels.username });
  if (removed.length === 0) throw new AppError("NOT_FOUND");

  await writeAudit({
    actorId: actor.id,
    action: "member.channel_removed",
    targetType: "user",
    targetId: input.userId,
    meta: { username: removed[0].username },
  });
  await emit("member.updated", { id: input.userId });
  return { id: input.channelId };
}

export async function setMemberAvatarRecord(actor: SessionUser, input: { id: string; fileId: string }) {
  const target = await loadMember(input.id);
  assertCanManage(actor, target);

  const [file] = await db.select({ kind: files.kind }).from(files).where(eq(files.id, input.fileId)).limit(1);
  if (!file || file.kind !== "image") throw new AppError("VALIDATION_ERROR", "Hãy chọn một ảnh.");

  const image = `/api/files/${input.fileId}`;
  await db.update(users).set({ image }).where(eq(users.id, input.id));
  await writeAudit({
    actorId: actor.id,
    action: "member.avatar_changed",
    targetType: "user",
    targetId: input.id,
  });
  await emit("member.updated", { id: input.id });
  return { image };
}
