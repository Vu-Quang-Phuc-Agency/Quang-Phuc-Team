import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { fromZonedTime } from "date-fns-tz";
import { db } from "@/db";
import { skills, trendItems, users, videoTasks } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { APP_TIME_ZONE, formatDate } from "@/lib/format";
import { notifyAdmins, notifyUsers } from "@/lib/notify";
import { emit } from "@/lib/realtime";
import type { TaskFilter, TaskOutput } from "./schemas";
import type { TaskAssignee, TaskCounts, TaskItem, TaskTrendOption } from "./types";

const EMPTY_COUNTS: TaskCounts = { todo: 0, submitted: 0, rejected: 0, approved: 0, cancelled: 0, all: 0 };

const taskColumns = {
  id: videoTasks.id,
  title: videoTasks.title,
  brief: videoTasks.brief,
  status: videoTasks.status,
  assigneeId: videoTasks.assigneeId,
  assigneeName: users.name,
  assigneeImage: users.image,
  trendId: videoTasks.trendId,
  trendTitle: trendItems.title,
  trendUrl: trendItems.url,
  skillTitle: skills.title,
  skillSlug: skills.slug,
  referenceUrl: videoTasks.referenceUrl,
  dueAt: videoTasks.dueAt,
  submissionUrl: videoTasks.submissionUrl,
  submissionNote: videoTasks.submissionNote,
  submittedAt: videoTasks.submittedAt,
  reviewNote: videoTasks.reviewNote,
  reviewedAt: videoTasks.reviewedAt,
  createdAt: videoTasks.createdAt,
  updatedAt: videoTasks.updatedAt,
};

function taskQuery() {
  return db
    .select(taskColumns)
    .from(videoTasks)
    .innerJoin(users, eq(users.id, videoTasks.assigneeId))
    .leftJoin(trendItems, eq(trendItems.id, videoTasks.trendId))
    .leftJoin(skills, and(eq(skills.id, trendItems.skillId), eq(skills.status, "published"), isNull(skills.deletedAt)));
}

function filterCondition(filter: TaskFilter): SQL | undefined {
  switch (filter) {
    case "todo":
      return inArray(videoTasks.status, ["assigned", "in_progress"]);
    case "submitted":
      return eq(videoTasks.status, "submitted");
    case "rejected":
      return eq(videoTasks.status, "rejected");
    case "approved":
      return eq(videoTasks.status, "approved");
    case "cancelled":
      return eq(videoTasks.status, "cancelled");
    default:
      return undefined;
  }
}

async function taskCounts(where?: SQL): Promise<TaskCounts> {
  const [row] = await db
    .select({
      todo: sql<number>`count(*) filter (where ${videoTasks.status} in ('assigned', 'in_progress'))::int`,
      submitted: sql<number>`count(*) filter (where ${videoTasks.status} = 'submitted')::int`,
      rejected: sql<number>`count(*) filter (where ${videoTasks.status} = 'rejected')::int`,
      approved: sql<number>`count(*) filter (where ${videoTasks.status} = 'approved')::int`,
      cancelled: sql<number>`count(*) filter (where ${videoTasks.status} = 'cancelled')::int`,
      all: sql<number>`count(*)::int`,
    })
    .from(videoTasks)
    .where(where);
  return row ?? EMPTY_COUNTS;
}

function dueDateFromInput(value: string | undefined): Date | null {
  if (!value) return null;
  const date = fromZonedTime(`${value}T23:59:59`, APP_TIME_ZONE);
  if (Number.isNaN(date.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Hạn hoàn thành không hợp lệ.", {
      dueAt: "Hạn hoàn thành không hợp lệ.",
    });
  }
  return date;
}

async function assertAssignable(userId: string) {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt), eq(users.banned, false), eq(users.status, "active")))
    .limit(1);
  if (!row) {
    throw new AppError("VALIDATION_ERROR", "Không thể giao việc cho tài khoản này.", {
      assigneeId: "Hãy chọn một thành viên đang hoạt động.",
    });
  }
}

async function assertTrendExists(trendId: string | null | undefined) {
  if (!trendId) return;
  const [row] = await db.select({ id: trendItems.id }).from(trendItems).where(eq(trendItems.id, trendId)).limit(1);
  if (!row) {
    throw new AppError("VALIDATION_ERROR", "Trend không tồn tại.", { trendId: "Trend không tồn tại." });
  }
}

async function loadTask(id: string) {
  const [row] = await db.select().from(videoTasks).where(eq(videoTasks.id, id)).limit(1);
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy việc này.");
  return row;
}

export async function createTaskRecord(actor: SessionUser, input: TaskOutput) {
  await Promise.all([assertAssignable(input.assigneeId), assertTrendExists(input.trendId)]);
  const dueAt = dueDateFromInput(input.dueAt);
  const [row] = await db
    .insert(videoTasks)
    .values({
      title: input.title,
      brief: input.brief ?? "",
      assigneeId: input.assigneeId,
      assignedBy: actor.id,
      trendId: input.trendId ?? null,
      referenceUrl: input.referenceUrl ?? null,
      dueAt,
    })
    .returning({ id: videoTasks.id });

  await writeAudit({
    actorId: actor.id,
    action: "task.created",
    targetType: "task",
    targetId: row.id,
    meta: { assigneeId: input.assigneeId },
  });
  await emit("task.updated", { id: row.id });
  await notifyUsers([input.assigneeId], {
    type: "task.assigned",
    title: `Việc mới: ${input.title}`,
    body: dueAt ? `Hạn hoàn thành: ${formatDate(dueAt)}.` : "Mở Việc của tôi để xem chi tiết.",
    link: "/tasks",
    exceptUserId: actor.id,
  });
  return { id: row.id };
}

export async function updateTaskRecord(actor: SessionUser, input: TaskOutput & { id: string }) {
  const task = await loadTask(input.id);
  if (task.status === "submitted") {
    throw new AppError("CONFLICT", "Việc đang chờ duyệt, chỉ có thể duyệt hoặc yêu cầu sửa.");
  }
  if (task.status === "approved" || task.status === "cancelled") {
    throw new AppError("CONFLICT", "Không thể sửa việc đã kết thúc.");
  }
  await Promise.all([assertAssignable(input.assigneeId), assertTrendExists(input.trendId)]);
  const dueAt = dueDateFromInput(input.dueAt);

  await db
    .update(videoTasks)
    .set({
      title: input.title,
      brief: input.brief ?? "",
      assigneeId: input.assigneeId,
      trendId: input.trendId ?? null,
      referenceUrl: input.referenceUrl ?? null,
      dueAt,
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, input.id));

  await writeAudit({
    actorId: actor.id,
    action: "task.updated",
    targetType: "task",
    targetId: input.id,
    meta: { fields: ["title", "brief", "assigneeId", "dueAt", "referenceUrl", "trendId"] },
  });
  await emit("task.updated", { id: input.id });
  if (input.assigneeId !== task.assigneeId) {
    await notifyUsers([input.assigneeId], {
      type: "task.assigned",
      title: `Việc mới: ${input.title}`,
      body: dueAt ? `Hạn hoàn thành: ${formatDate(dueAt)}.` : "Mở Việc của tôi để xem chi tiết.",
      link: "/tasks",
      exceptUserId: actor.id,
    });
  }
  return { id: input.id };
}

function assertAssignee(actor: SessionUser, task: { assigneeId: string }) {
  if (task.assigneeId !== actor.id) {
    throw new AppError("FORBIDDEN", "Bạn chỉ có thể thao tác trên việc được giao cho mình.");
  }
}

export async function startTaskRecord(actor: SessionUser, id: string) {
  const task = await loadTask(id);
  assertAssignee(actor, task);
  if (task.status === "in_progress") return { id, status: "in_progress" as const };
  if (task.status !== "assigned" && task.status !== "rejected") {
    throw new AppError("CONFLICT", "Việc này không ở trạng thái có thể bắt đầu.");
  }
  await db.update(videoTasks).set({ status: "in_progress", updatedAt: new Date() }).where(eq(videoTasks.id, id));
  await writeAudit({ actorId: actor.id, action: "task.started", targetType: "task", targetId: id });
  await emit("task.updated", { id });
  return { id, status: "in_progress" as const };
}

export async function submitTaskRecord(
  actor: SessionUser,
  input: { id: string; submissionUrl: string; submissionNote: string },
) {
  const task = await loadTask(input.id);
  assertAssignee(actor, task);
  if (!["assigned", "in_progress", "rejected"].includes(task.status)) {
    throw new AppError("CONFLICT", "Việc này không ở trạng thái có thể gửi video.");
  }

  await db
    .update(videoTasks)
    .set({
      status: "submitted",
      submissionUrl: input.submissionUrl,
      submissionNote: input.submissionNote,
      submittedAt: new Date(),
      reviewNote: "",
      reviewedBy: null,
      reviewedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(videoTasks.id, input.id));

  await writeAudit({
    actorId: actor.id,
    action: "task.submitted",
    targetType: "task",
    targetId: input.id,
  });
  await emit("task.updated", { id: input.id });
  await notifyAdmins({
    type: "task.submitted",
    title: `Video chờ duyệt: ${task.title}`,
    body: `${actor.name} đã gửi video.`,
    link: "/admin/tasks",
    exceptUserId: actor.id,
  });
  return { id: input.id, status: "submitted" as const };
}

export async function reviewTaskRecord(
  actor: SessionUser,
  input: { id: string; decision: "approved" | "rejected"; note: string },
) {
  const task = await loadTask(input.id);
  if (task.status !== "submitted") {
    throw new AppError("CONFLICT", "Chỉ có thể duyệt việc đang chờ duyệt.");
  }
  const now = new Date();
  await db
    .update(videoTasks)
    .set({
      status: input.decision,
      reviewNote: input.note,
      reviewedBy: actor.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(videoTasks.id, input.id));

  await writeAudit({
    actorId: actor.id,
    action: input.decision === "approved" ? "task.approved" : "task.rejected",
    targetType: "task",
    targetId: input.id,
  });
  await emit("task.updated", { id: input.id });
  await notifyUsers([task.assigneeId], {
    type: input.decision === "approved" ? "task.approved" : "task.rejected",
    title: input.decision === "approved" ? `Video đã được duyệt: ${task.title}` : `Cần sửa video: ${task.title}`,
    body: input.note || (input.decision === "approved" ? "Video đã được duyệt." : ""),
    link: "/tasks",
    exceptUserId: actor.id,
  });
  return { id: input.id, status: input.decision };
}

export async function cancelTaskRecord(actor: SessionUser, input: { id: string; note: string }) {
  const task = await loadTask(input.id);
  if (task.status === "approved" || task.status === "cancelled") {
    throw new AppError("CONFLICT", "Không thể hủy việc đã kết thúc.");
  }
  const now = new Date();
  await db
    .update(videoTasks)
    .set({
      status: "cancelled",
      reviewNote: input.note,
      reviewedBy: actor.id,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(videoTasks.id, input.id));

  await writeAudit({
    actorId: actor.id,
    action: "task.cancelled",
    targetType: "task",
    targetId: input.id,
  });
  await emit("task.updated", { id: input.id });
  await notifyUsers([task.assigneeId], {
    type: "task.cancelled",
    title: `Việc đã hủy: ${task.title}`,
    body: input.note || `Việc đã được hủy bởi ${actor.name}.`,
    link: "/tasks",
    exceptUserId: actor.id,
  });
  return { id: input.id, status: "cancelled" as const };
}

export async function listMyTasks(
  userId: string,
  filter: TaskFilter,
  limit = 200,
): Promise<{ items: TaskItem[]; counts: TaskCounts }> {
  const [items, counts] = await Promise.all([
    taskQuery()
      .where(and(eq(videoTasks.assigneeId, userId), filterCondition(filter)))
      .orderBy(asc(videoTasks.dueAt), desc(videoTasks.createdAt))
      .limit(limit),
    taskCounts(eq(videoTasks.assigneeId, userId)),
  ]);
  return { items, counts };
}

export async function getMyTaskCounts(userId: string): Promise<TaskCounts> {
  return taskCounts(eq(videoTasks.assigneeId, userId));
}

export async function listAdminTasks(input: { filter: TaskFilter; q?: string }) {
  const conditions = [filterCondition(input.filter)];
  if (input.q) {
    const pattern = `%${input.q.replace(/[%_\\]/g, "\\$&")}%`;
    conditions.push(
      or(ilike(videoTasks.title, pattern), ilike(videoTasks.brief, pattern), ilike(users.name, pattern))!,
    );
  }
  const order = input.filter === "submitted" ? asc(videoTasks.submittedAt) : desc(videoTasks.createdAt);
  const [items, counts] = await Promise.all([
    taskQuery()
      .where(and(...conditions))
      .orderBy(order)
      .limit(300),
    taskCounts(),
  ]);
  return { items, counts };
}

export async function listTaskAssignees(): Promise<TaskAssignee[]> {
  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      image: users.image,
      role: users.role,
    })
    .from(users)
    .where(and(isNull(users.deletedAt), eq(users.banned, false), eq(users.status, "active")))
    .orderBy(asc(users.name))
    .limit(200);
}

export async function listTaskTrends(): Promise<TaskTrendOption[]> {
  return db
    .select({
      id: trendItems.id,
      title: trendItems.title,
      type: trendItems.type,
      url: trendItems.url,
    })
    .from(trendItems)
    .where(eq(trendItems.status, "published"))
    .orderBy(desc(trendItems.firstSeenAt))
    .limit(100);
}
