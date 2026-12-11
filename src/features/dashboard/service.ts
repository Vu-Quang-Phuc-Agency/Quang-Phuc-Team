import "server-only";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  articles,
  auditLogs,
  contentReports,
  downloads,
  feedbackSubmissions,
  guides,
  learningProgress,
  materials,
  memberApplications,
  skills,
  trendItems,
  users,
  videoTasks,
} from "@/db/schema";
import { AUDIT_LABELS } from "@/lib/audit-labels";
import { startOfTodayInVietnam } from "@/lib/format";

const ONLINE_WINDOW_MS = 2 * 60_000;

/** Admin overview numbers. Each is a cheap count; the page refreshes on realtime events. */
export async function getDashboard() {
  const now = Date.now();
  const today = startOfTodayInVietnam();
  const [
    [members],
    [pendingTrends],
    [pendingTasks],
    [publishedSkills],
    [downloadsToday],
    [completionsToday],
    [newMembers],
    activity,
    [publishedGuides],
    [publishedMaterials],
    [publishedArticles],
    [openReports],
    [applicationQueue],
    [feedbackQueue],
  ] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        online: sql<number>`count(*) filter (where ${users.lastSeenAt} >= ${new Date(now - ONLINE_WINDOW_MS)})::int`,
      })
      .from(users)
      .where(and(isNull(users.deletedAt), eq(users.status, "active"), eq(users.banned, false))),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(trendItems)
      .where(eq(trendItems.status, "pending")),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(videoTasks)
      .where(eq(videoTasks.status, "submitted")),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(skills)
      .where(and(eq(skills.status, "published"), isNull(skills.deletedAt))),
    db
      .select({
        ok: sql<number>`count(*) filter (where ${downloads.status} = 'ok')::int`,
        failed: sql<number>`count(*) filter (where ${downloads.status} = 'failed')::int`,
      })
      .from(downloads)
      .where(gte(downloads.createdAt, today)),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(learningProgress)
      .where(and(eq(learningProgress.status, "completed"), gte(learningProgress.completedAt, today))),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(users)
      .where(and(isNull(users.deletedAt), gte(users.joinedAt, new Date(now - 30 * 24 * 60 * 60_000)))),
    db
      .select({ action: auditLogs.action, createdAt: auditLogs.createdAt, actorName: users.name })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(8),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(guides)
      .where(and(eq(guides.status, "published"), isNull(guides.deletedAt))),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(materials)
      .where(and(eq(materials.status, "published"), isNull(materials.deletedAt))),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(articles)
      .where(and(eq(articles.status, "published"), isNull(articles.deletedAt))),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(contentReports)
      .where(eq(contentReports.status, "open")),
    db
      .select({
        pending: sql<number>`count(*) filter (where ${memberApplications.status} = 'PENDING_APPROVAL')::int`,
        underReview: sql<number>`count(*) filter (where ${memberApplications.status} = 'UNDER_REVIEW')::int`,
        needMoreInfo: sql<number>`count(*) filter (where ${memberApplications.status} = 'NEED_MORE_INFO')::int`,
        approved: sql<number>`count(*) filter (where ${memberApplications.status} = 'APPROVED')::int`,
      })
      .from(memberApplications),
    db
      .select({
        fresh: sql<number>`count(*) filter (where ${feedbackSubmissions.status} = 'new')::int`,
        inProgress: sql<number>`count(*) filter (where ${feedbackSubmissions.status} in ('received', 'in_progress'))::int`,
      })
      .from(feedbackSubmissions),
  ]);

  return {
    members: members?.total ?? 0,
    onlineNow: members?.online ?? 0,
    pendingTrends: pendingTrends?.value ?? 0,
    pendingTasks: pendingTasks?.value ?? 0,
    publishedSkills: publishedSkills?.value ?? 0,
    downloadsToday: downloadsToday?.ok ?? 0,
    failedDownloadsToday: downloadsToday?.failed ?? 0,
    completionsToday: completionsToday?.value ?? 0,
    newMembers: newMembers?.value ?? 0,
    publishedGuides: publishedGuides?.value ?? 0,
    publishedMaterials: publishedMaterials?.value ?? 0,
    publishedArticles: publishedArticles?.value ?? 0,
    openReports: openReports?.value ?? 0,
    pendingApplications:
      (applicationQueue?.pending ?? 0) + (applicationQueue?.underReview ?? 0) + (applicationQueue?.needMoreInfo ?? 0),
    applicationsNeedInfo: applicationQueue?.needMoreInfo ?? 0,
    approvedApplications: applicationQueue?.approved ?? 0,
    newFeedback: feedbackQueue?.fresh ?? 0,
    feedbackInProgress: feedbackQueue?.inProgress ?? 0,
    activity: activity.map((a) => ({ ...a, label: AUDIT_LABELS[a.action] ?? a.action.replace(/[._]/g, " ") })),
  };
}
