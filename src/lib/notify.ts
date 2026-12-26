import "server-only";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { emit } from "@/lib/realtime";

type NotificationEntry = {
  type: string;
  title: string;
  body?: string;
  link?: string;
  exceptUserId?: string | null;
};

/** One batch insert for a known set of recipients. Team is small (~100). */
export async function notifyUsers(userIds: string[], entry: NotificationEntry) {
  const recipients = [...new Set(userIds)].filter((id) => id !== entry.exceptUserId);
  if (recipients.length === 0) return 0;

  await db.insert(notifications).values(
    recipients.map((userId) => ({
      userId,
      type: entry.type,
      title: entry.title,
      body: entry.body ?? "",
      link: entry.link ?? null,
    })),
  );
  await emit("notification.created", {});
  return recipients.length;
}

/** Sends one notification to every active member (not banned, not removed, except the given actor). */
export async function notifyActiveMembers(entry: NotificationEntry) {
  const recipients = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        isNull(users.deletedAt),
        eq(users.banned, false),
        eq(users.status, "active"),
        entry.exceptUserId ? ne(users.id, entry.exceptUserId) : undefined,
      ),
    );
  return notifyUsers(
    recipients.map((recipient) => recipient.id),
    { ...entry, exceptUserId: undefined },
  );
}

/** Sends one notification to every active admin. */
export async function notifyAdmins(entry: NotificationEntry) {
  const recipients = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        isNull(users.deletedAt),
        eq(users.banned, false),
        eq(users.status, "active"),
        eq(users.role, "admin"),
        entry.exceptUserId ? ne(users.id, entry.exceptUserId) : undefined,
      ),
    );
  return notifyUsers(
    recipients.map((recipient) => recipient.id),
    { ...entry, exceptUserId: undefined },
  );
}
