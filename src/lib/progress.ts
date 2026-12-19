import "server-only";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { learningProgress, skills } from "@/db/schema";

export type LearningStats = { done: number; total: number };

const isLive = and(eq(skills.status, "published"), isNull(skills.deletedAt));

/**
 * Learning progress (docs/04-architecture.md): completed published lessons / all published lessons.
 * Batched so list screens stay at two queries however many members are passed in.
 */
export async function computeTeamLearningStats(userIds: string[]): Promise<Map<string, LearningStats>> {
  const stats = new Map<string, LearningStats>();
  if (userIds.length === 0) return stats;

  const [published] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(skills)
    .where(isLive);
  const done = await db
    .select({ userId: learningProgress.userId, done: sql<number>`count(*)::int` })
    .from(learningProgress)
    .innerJoin(skills, eq(skills.id, learningProgress.skillId))
    .where(and(inArray(learningProgress.userId, userIds), eq(learningProgress.status, "completed"), isLive))
    .groupBy(learningProgress.userId);

  const doneByUser = new Map(done.map((row) => [row.userId, row.done]));
  for (const userId of userIds) {
    stats.set(userId, { done: doneByUser.get(userId) ?? 0, total: published?.total ?? 0 });
  }
  return stats;
}

export async function computeLearningStats(userId: string): Promise<LearningStats> {
  return (await computeTeamLearningStats([userId])).get(userId) ?? { done: 0, total: 0 };
}
