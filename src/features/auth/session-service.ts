import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { getSession } from "@/lib/session";
import { describeUserAgent, type DeviceKind } from "@/lib/user-agent";

export type MySession = {
  id: string;
  deviceLabel: string;
  deviceKind: DeviceKind;
  ipAddress: string | null;
  createdAt: Date;
  expiresAt: Date;
  isCurrent: boolean;
};

/** Active sessions of the signed-in user, current device first. Tokens never leave the server. */
export async function getMySessions(): Promise<MySession[]> {
  const session = await getSession();
  if (!session) return [];

  const rows = await db
    .select({
      id: sessions.id,
      ipAddress: sessions.ipAddress,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, session.user.id), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sessions.updatedAt));

  return rows
    .map((row) => {
      const device = describeUserAgent(row.userAgent);
      return {
        id: row.id,
        deviceLabel: device.label,
        deviceKind: device.kind,
        ipAddress: row.ipAddress,
        createdAt: row.createdAt,
        expiresAt: row.expiresAt,
        isCurrent: row.id === session.session.id,
      };
    })
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
}
