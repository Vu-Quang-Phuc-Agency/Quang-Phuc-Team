import "server-only";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { learningProgress, skills, users } from "@/db/schema";

export type TeamActivity = {
  id: string;
  userId: string;
  userName: string;
  userImage: string | null;
  skillTitle: string;
  skillSlug: string;
  completedAt: Date;
};

/** Recent lessons completed by the team — real activity only, no invented stats. */
export async function listRecentTeamActivity(limit = 5): Promise<TeamActivity[]> {
  const rows = await db
    .select({
      userId: users.id,
      userName: users.name,
      userImage: users.image,
      skillId: skills.id,
      skillTitle: skills.title,
      skillSlug: skills.slug,
      completedAt: learningProgress.completedAt,
    })
    .from(learningProgress)
    .innerJoin(users, eq(users.id, learningProgress.userId))
    .innerJoin(
      skills,
      and(eq(skills.id, learningProgress.skillId), eq(skills.status, "published"), isNull(skills.deletedAt)),
    )
    .where(
      and(eq(learningProgress.status, "completed"), isNotNull(learningProgress.completedAt), isNull(users.deletedAt)),
    )
    .orderBy(desc(learningProgress.completedAt))
    .limit(limit);

  return rows.flatMap((row) =>
    row.completedAt
      ? [
          {
            id: `${row.userId}:${row.skillId}`,
            userId: row.userId,
            userName: row.userName,
            userImage: row.userImage,
            skillTitle: row.skillTitle,
            skillSlug: row.skillSlug,
            completedAt: row.completedAt,
          },
        ]
      : [],
  );
}
