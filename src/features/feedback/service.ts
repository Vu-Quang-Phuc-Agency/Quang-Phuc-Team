import "server-only";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { feedbackSubmissions, files, users, type FeedbackStatus } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { getThongtinFormSettings } from "@/lib/form-settings";
import { notifyAdmins } from "@/lib/notify";
import { generatePublicCode } from "@/lib/public-code";
import { emit } from "@/lib/realtime";
import type { CreateFeedbackInput } from "./schemas";

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && "code" in current && (current as { code?: unknown }).code === "23505")
      return true;
    current = typeof current === "object" && "cause" in current ? (current as { cause?: unknown }).cause : null;
  }
  return false;
}

export async function submitFeedback(input: CreateFeedbackInput) {
  if (input.website) throw new AppError("VALIDATION_ERROR", "Không gửi được góp ý. Hãy thử lại.");

  const settings = await getThongtinFormSettings();
  if (!settings.feedbackEnabled) throw new AppError("FORBIDDEN", "Biểu mẫu góp ý đang tạm đóng.");

  if (input.attachmentId) {
    const [file] = await db
      .select({ id: files.id, kind: files.kind })
      .from(files)
      .where(eq(files.id, input.attachmentId))
      .limit(1);
    if (!file) throw new AppError("VALIDATION_ERROR", "Tệp đính kèm không tồn tại.");
    if (file.kind === "video") throw new AppError("VALIDATION_ERROR", "Góp ý chỉ nhận ảnh, PDF hoặc tệp ZIP.");
  }

  let created: { id: string; code: string; createdAt: Date } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    try {
      const [row] = await db
        .insert(feedbackSubmissions)
        .values({
          code: generatePublicCode("PB"),
          fullName: input.fullName,
          contact: input.contact,
          title: input.title,
          category: input.category,
          content: input.content,
          attachmentId: input.attachmentId ?? null,
        })
        .returning({
          id: feedbackSubmissions.id,
          code: feedbackSubmissions.code,
          createdAt: feedbackSubmissions.createdAt,
        });
      created = row;
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 4) throw error;
    }
  }
  if (!created) throw new AppError("INTERNAL_ERROR", "Không tạo được mã góp ý. Hãy thử lại.");

  try {
    await notifyAdmins({
      type: "feedback.created",
      title: "Góp ý mới",
      body: `${input.fullName}: ${input.title}`,
      link: "/admin/feedback",
    });
  } catch (error) {
    console.error("[feedback] could not notify admins", error);
  }
  await writeAudit({
    actorId: null,
    action: "feedback.updated",
    targetType: "feedback",
    targetId: created.id,
    meta: { event: "submitted", code: created.code },
  });
  await emit("feedback.updated", { id: created.id });

  return { code: created.code, status: "new" as const, createdAt: created.createdAt };
}

export async function listFeedbackForAdmin(input: { status: "all" | FeedbackStatus; q: string }) {
  const conditions = [];
  if (input.status !== "all") conditions.push(eq(feedbackSubmissions.status, input.status));
  if (input.q) {
    const pattern = `%${escapeLike(input.q)}%`;
    conditions.push(
      or(
        ilike(feedbackSubmissions.code, pattern),
        ilike(feedbackSubmissions.fullName, pattern),
        ilike(feedbackSubmissions.contact, pattern),
        ilike(feedbackSubmissions.title, pattern),
      ),
    );
  }

  return db
    .select({
      id: feedbackSubmissions.id,
      code: feedbackSubmissions.code,
      fullName: feedbackSubmissions.fullName,
      contact: feedbackSubmissions.contact,
      title: feedbackSubmissions.title,
      category: feedbackSubmissions.category,
      content: feedbackSubmissions.content,
      status: feedbackSubmissions.status,
      adminNote: feedbackSubmissions.adminNote,
      attachmentId: feedbackSubmissions.attachmentId,
      attachmentName: files.originalName,
      createdAt: feedbackSubmissions.createdAt,
      updatedAt: feedbackSubmissions.updatedAt,
      handlerName: users.name,
    })
    .from(feedbackSubmissions)
    .leftJoin(files, eq(files.id, feedbackSubmissions.attachmentId))
    .leftJoin(users, eq(users.id, feedbackSubmissions.handledBy))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(feedbackSubmissions.createdAt))
    .limit(300);
}

export async function updateFeedbackStatus(
  actor: SessionUser,
  input: { id: string; status: "received" | "in_progress" | "resolved"; adminNote: string },
) {
  const [existing] = await db
    .select({ id: feedbackSubmissions.id, code: feedbackSubmissions.code })
    .from(feedbackSubmissions)
    .where(eq(feedbackSubmissions.id, input.id))
    .limit(1);
  if (!existing) throw new AppError("NOT_FOUND", "Không tìm thấy góp ý.");

  await db
    .update(feedbackSubmissions)
    .set({
      status: input.status,
      adminNote: input.adminNote,
      handledBy: actor.id,
      handledAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(feedbackSubmissions.id, input.id));

  await writeAudit({
    actorId: actor.id,
    action: "feedback.updated",
    targetType: "feedback",
    targetId: input.id,
    meta: { code: existing.code, status: input.status },
  });
  await emit("feedback.updated", { id: input.id });
  return { id: input.id, status: input.status };
}
