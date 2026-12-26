import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { notifyActiveMembers } from "@/lib/notify";

const SENT = "announcement.sent";

type AnnouncementMeta = { title?: string; body?: string; link?: string; recipients?: number };

/** Puts the announcement in every active member's bell. The history lives in the audit log. */
export async function sendAnnouncement(actor: SessionUser, input: { title: string; body: string; link: string }) {
  const recipients = await notifyActiveMembers({
    type: "announcement",
    title: input.title,
    body: input.body,
    link: input.link || undefined,
    exceptUserId: actor.id,
  });
  await writeAudit({
    actorId: actor.id,
    action: SENT,
    targetType: "announcement",
    targetId: crypto.randomUUID(),
    meta: { title: input.title, body: input.body, link: input.link, recipients },
  });
  return { recipients };
}

export async function listAnnouncements(limit = 50) {
  const rows = await db
    .select({ id: auditLogs.id, meta: auditLogs.meta, createdAt: auditLogs.createdAt, senderName: users.name })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(and(eq(auditLogs.action, SENT), eq(auditLogs.targetType, "announcement")))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
  return rows.map((row) => {
    const meta = row.meta as AnnouncementMeta;
    return {
      id: row.id,
      title: meta.title ?? "",
      body: meta.body ?? "",
      link: meta.link ?? "",
      recipients: meta.recipients ?? 0,
      senderName: row.senderName,
      createdAt: row.createdAt,
    };
  });
}
