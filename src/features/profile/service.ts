import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export async function getMyProfileOverview(userId: string) {
  const [profile] = await db.select({ joinedAt: users.joinedAt }).from(users).where(eq(users.id, userId)).limit(1);
  return { joinedAt: profile?.joinedAt ?? null };
}
