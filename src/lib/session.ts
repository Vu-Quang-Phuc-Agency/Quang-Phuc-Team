import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { getSessionCookie } from "better-auth/cookies";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { auth, type SessionUser } from "@/lib/auth";
import { can, type Permission } from "@/lib/permissions";

const PRESENCE_TOUCH_MS = 60_000;

/** Current session, de-duplicated per request. */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** For pages inside the app: signed in, password changed and profile completed. */
export const requireUser = cache(async (): Promise<SessionUser> => {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.user.mustChangePassword) redirect("/change-password");
  if (session.user.mustCompleteProfile) redirect("/onboarding");
  // Presence is a side effect — never block the page render for it.
  after(() => touchLastSeen(session.user.id));
  return session.user;
});

/** Updates lastSeenAt at most once a minute (powers the "online" dot). */
async function touchLastSeen(userId: string) {
  const now = new Date();
  await db
    .update(users)
    .set({ lastSeenAt: now })
    .where(
      and(
        eq(users.id, userId),
        or(isNull(users.lastSeenAt), lt(users.lastSeenAt, new Date(now.getTime() - PRESENCE_TOUCH_MS))),
      ),
    );
}

/** For admin pages: hides the page entirely (404) when the permission is missing. */
export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user, permission)) notFound();
  return user;
}

type FullSession = NonNullable<Awaited<ReturnType<typeof getSession>>>;

const MEDIA_SESSION_TTL_MS = 30_000;
const MEDIA_SESSION_MAX = 500;
const mediaSessions = new Map<string, { session: FullSession; expires: number }>();

/**
 * Session for image and video routes only. One page asks for dozens of files at once, so a verified
 * session is remembered for 30 seconds instead of asking the database for every file. Pages, actions
 * and every write keep using getSession (docs/03-conventions.md §10).
 */
export async function getMediaSession(): Promise<FullSession | null> {
  const token = getSessionCookie(await headers());
  if (!token) return null;
  const known = mediaSessions.get(token);
  if (known && known.expires > Date.now()) return known.session;
  mediaSessions.delete(token);
  const session = await getSession();
  if (!session) return null;
  if (mediaSessions.size >= MEDIA_SESSION_MAX) mediaSessions.clear();
  mediaSessions.set(token, { session, expires: Date.now() + MEDIA_SESSION_TTL_MS });
  return session;
}
