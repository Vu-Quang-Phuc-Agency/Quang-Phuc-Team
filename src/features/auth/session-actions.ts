"use server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { action } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { getSession } from "@/lib/session";
import { revokeSessionSchema } from "./schemas";

async function currentSessionId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new AppError("UNAUTHENTICATED");
  return session.session.id;
}

/** Signs out one of the user's other devices. The current session is protected. */
export const revokeMySession = action({
  schema: revokeSessionSchema,
  handler: async (input, { user }) => {
    const currentId = await currentSessionId();
    if (input.id === currentId) {
      throw new AppError("VALIDATION_ERROR", "Đây là thiết bị hiện tại. Hãy dùng nút Đăng xuất.");
    }

    const deleted = await db
      .delete(sessions)
      .where(and(eq(sessions.id, input.id), eq(sessions.userId, user.id)))
      .returning({ id: sessions.id });
    if (deleted.length === 0) throw new AppError("NOT_FOUND", "Không tìm thấy phiên đăng nhập này.");

    return { id: input.id };
  },
});

/** Signs out every other device, keeping the current session signed in. */
export const revokeOtherSessions = action({
  schema: z.object({}),
  handler: async (_input, { user }) => {
    const currentId = await currentSessionId();
    const deleted = await db
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), ne(sessions.id, currentId)))
      .returning({ id: sessions.id });

    return { count: deleted.length };
  },
});
