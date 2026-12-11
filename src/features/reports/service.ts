import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contentReports, users } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { emit } from "@/lib/realtime";
import type { CreateReportInput } from "./schemas";

export async function createReport(actor: SessionUser, input: CreateReportInput) {
  const [row] = await db
    .insert(contentReports)
    .values({
      userId: actor.id,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      targetTitle: input.targetTitle,
      targetHref: input.targetHref ?? "",
      message: input.message,
    })
    .returning({ id: contentReports.id });
  await writeAudit({
    actorId: actor.id,
    action: "report.created",
    targetType: "report",
    targetId: row.id,
    meta: { targetType: input.targetType, targetTitle: input.targetTitle },
  });
  await emit("report.updated", { id: row.id });
  return { id: row.id };
}

export async function listReportsForAdmin(status: "all" | "open" | "resolved") {
  const conditions = status === "all" ? [] : [eq(contentReports.status, status)];
  return db
    .select({
      id: contentReports.id,
      targetType: contentReports.targetType,
      targetId: contentReports.targetId,
      targetTitle: contentReports.targetTitle,
      targetHref: contentReports.targetHref,
      message: contentReports.message,
      status: contentReports.status,
      resolutionNote: contentReports.resolutionNote,
      resolvedAt: contentReports.resolvedAt,
      createdAt: contentReports.createdAt,
      reporterName: users.name,
      reporterUsername: users.username,
    })
    .from(contentReports)
    .innerJoin(users, eq(users.id, contentReports.userId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(contentReports.createdAt))
    .limit(200);
}

export async function resolveReport(actor: SessionUser, id: string, resolutionNote: string) {
  const result = await db
    .update(contentReports)
    .set({
      status: "resolved",
      resolutionNote,
      resolvedBy: actor.id,
      resolvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(contentReports.id, id), eq(contentReports.status, "open")))
    .returning({ id: contentReports.id });
  if (result.length === 0) throw new AppError("NOT_FOUND", "Báo lỗi không tồn tại hoặc đã được xử lý.");
  await writeAudit({
    actorId: actor.id,
    action: "report.resolved",
    targetType: "report",
    targetId: id,
    meta: resolutionNote ? { note: resolutionNote } : undefined,
  });
  await emit("report.updated", { id });
  return { id };
}
