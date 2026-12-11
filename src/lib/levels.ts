import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { learningProgress, levels, skills } from "@/db/schema";
import { AppError } from "@/lib/errors";

export type LevelStatus = {
  id: string;
  number: number;
  name: string;
  description: string;
  requiredTotal: number;
  requiredDone: number;
  unlocked: boolean;
  complete: boolean;
};

/**
 * Level rule (docs/01-scope.md): Level N+1 opens when every required skill in Level N is completed.
 * Levels without required skills count as complete. Level 1 is always open.
 * Shared by the learning feature and the skill feature, so it lives in lib/.
 */
export async function computeLevelStatus(
  userId: string,
): Promise<{ levels: LevelStatus[]; currentLevelId: string | null }> {
  // One roundtrip: count required skills and this user's completions per level.
  const levelRows = await db
    .select({
      id: levels.id,
      number: levels.number,
      name: levels.name,
      description: levels.description,
      requiredTotal: sql<number>`count(${skills.id})::int`,
      requiredDone: sql<number>`count(${skills.id}) filter (where ${learningProgress.status} = 'completed')::int`,
    })
    .from(levels)
    .leftJoin(
      skills,
      and(
        eq(skills.levelId, levels.id),
        eq(skills.status, "published"),
        isNull(skills.deletedAt),
        eq(skills.isRequired, true),
      ),
    )
    .leftJoin(
      learningProgress,
      and(
        eq(learningProgress.skillId, skills.id),
        eq(learningProgress.userId, userId),
        eq(learningProgress.status, "completed"),
      ),
    )
    .groupBy(levels.id)
    .orderBy(asc(levels.sortOrder), asc(levels.number));

  const result: LevelStatus[] = [];
  let previousComplete = true;
  for (const level of levelRows) {
    const complete = level.requiredDone === level.requiredTotal;
    result.push({
      id: level.id,
      number: level.number,
      name: level.name,
      description: level.description,
      requiredTotal: level.requiredTotal,
      requiredDone: level.requiredDone,
      unlocked: previousComplete,
      complete,
    });
    previousComplete = previousComplete && complete;
  }

  // Current level = first unlocked level that is not complete; if everything is done, the last level.
  const current = result.find((l) => l.unlocked && !l.complete) ?? result[result.length - 1] ?? null;
  return { levels: result, currentLevelId: current?.id ?? null };
}

export type TeamLevelSummary = {
  currentLevelNumber: number | null;
  currentLevelName: string | null;
  requiredDone: number;
  requiredTotal: number;
  completedLevels: number;
};

/**
 * Batched version of the level rule for list screens (team matrix, member list).
 * Three queries total regardless of how many members are passed in.
 */
export async function computeTeamLevelSummaries(userIds: string[]): Promise<Map<string, TeamLevelSummary>> {
  const summary = new Map<string, TeamLevelSummary>();
  if (userIds.length === 0) return summary;

  const levelRows = await db.select().from(levels).orderBy(asc(levels.sortOrder), asc(levels.number));
  const required = await db
    .select({ id: skills.id, levelId: skills.levelId })
    .from(skills)
    .where(and(eq(skills.status, "published"), isNull(skills.deletedAt), eq(skills.isRequired, true)));
  const done = await db
    .select({ userId: learningProgress.userId, skillId: learningProgress.skillId })
    .from(learningProgress)
    .where(and(inArray(learningProgress.userId, userIds), eq(learningProgress.status, "completed")));

  const doneByUser = new Map<string, Set<string>>();
  for (const row of done) {
    const set = doneByUser.get(row.userId) ?? new Set<string>();
    set.add(row.skillId);
    doneByUser.set(row.userId, set);
  }

  for (const userId of userIds) {
    const mine = doneByUser.get(userId) ?? new Set<string>();
    let previousComplete = true;
    let current: { number: number; name: string; done: number; total: number } | null = null;
    let completedLevels = 0;

    for (const level of levelRows) {
      const inLevel = required.filter((s) => s.levelId === level.id);
      const requiredDone = inLevel.filter((s) => mine.has(s.id)).length;
      const complete = requiredDone === inLevel.length;
      if (complete) completedLevels += 1;
      if (!current && previousComplete && !complete) {
        current = { number: level.number, name: level.name, done: requiredDone, total: inLevel.length };
      }
      previousComplete = previousComplete && complete;
    }

    const last = levelRows[levelRows.length - 1];
    if (!current && last) {
      const inLevel = required.filter((s) => s.levelId === last.id);
      current = { number: last.number, name: last.name, done: inLevel.length, total: inLevel.length };
    }

    summary.set(userId, {
      currentLevelNumber: current?.number ?? null,
      currentLevelName: current?.name ?? null,
      requiredDone: current?.done ?? 0,
      requiredTotal: current?.total ?? 0,
      completedLevels,
    });
  }

  return summary;
}

/** Server-side guard for opening a single skill (the UI hides locked skills too). */
export async function assertSkillUnlocked(userId: string, levelId: string | null) {
  if (!levelId) return;
  const { levels: all } = await computeLevelStatus(userId);
  const level = all.find((l) => l.id === levelId);
  if (level && !level.unlocked) {
    throw new AppError("FORBIDDEN", "Bài này thuộc level chưa mở. Hãy hoàn thành các bài bắt buộc ở level trước.");
  }
}
