import "server-only";
import { and, asc, desc, eq, ilike, ne, or } from "drizzle-orm";
import { auth, toSyntheticEmail, type SessionUser } from "@/lib/auth";
import { db } from "@/db";
import { memberApplicationEvents, memberApplications, users, type MemberApplicationStatus } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { AppError } from "@/lib/errors";
import { getThongtinFormSettings } from "@/lib/form-settings";
import { notifyAdmins, notifyUsers } from "@/lib/notify";
import { hashPassword } from "@/lib/password";
import { generatePublicCode } from "@/lib/public-code";
import { emit } from "@/lib/realtime";
import {
  APPLICATION_UPDATE_FIELDS,
  type ApplicationUpdateField,
  type CreateApplicationInput,
  type UpdateApplicationInput,
} from "./schemas";

const SAFE_COLUMNS = {
  id: memberApplications.id,
  code: memberApplications.code,
  userId: memberApplications.userId,
  username: memberApplications.username,
  fullName: memberApplications.fullName,
  phone: memberApplications.phone,
  zaloPhone: memberApplications.zaloPhone,
  zaloName: memberApplications.zaloName,
  contactEmail: memberApplications.contactEmail,
  department: memberApplications.department,
  skills: memberApplications.skills,
  otherSkills: memberApplications.otherSkills,
  capcutExperience: memberApplications.capcutExperience,
  availability: memberApplications.availability,
  reason: memberApplications.reason,
  introduction: memberApplications.introduction,
  status: memberApplications.status,
  adminMessage: memberApplications.adminMessage,
  requestedFields: memberApplications.requestedFields,
  submittedAt: memberApplications.submittedAt,
  reviewedAt: memberApplications.reviewedAt,
  createdAt: memberApplications.createdAt,
  updatedAt: memberApplications.updatedAt,
} as const;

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

async function findApplicationByCredentials(code: string, password: string) {
  const [application] = await db.select().from(memberApplications).where(eq(memberApplications.code, code)).limit(1);

  if (!application) throw new AppError("NOT_FOUND", "Mã hồ sơ hoặc mật khẩu chưa đúng.");
  const ctx = await auth.$context;
  const valid = await ctx.password.verify({ hash: application.passwordHash, password });
  if (!valid) throw new AppError("NOT_FOUND", "Mã hồ sơ hoặc mật khẩu chưa đúng.");
  return application;
}

function requestedFieldList(value: string[]): ApplicationUpdateField[] {
  return value.filter((item): item is ApplicationUpdateField =>
    (APPLICATION_UPDATE_FIELDS as readonly string[]).includes(item),
  );
}

export async function submitApplication(input: CreateApplicationInput) {
  if (input.website) throw new AppError("VALIDATION_ERROR", "Không gửi được hồ sơ. Hãy thử lại.");

  const settings = await getThongtinFormSettings();
  if (!settings.registrationEnabled) {
    throw new AppError("FORBIDDEN", "Biểu mẫu đăng ký đang tạm đóng. Hãy liên hệ ban quản trị.");
  }

  const [usernameTaken, applicationTaken] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.username, input.username)).limit(1),
    db
      .select({ id: memberApplications.id })
      .from(memberApplications)
      .where(eq(memberApplications.username, input.username))
      .limit(1),
  ]);
  if (usernameTaken.length > 0 || applicationTaken.length > 0) {
    throw new AppError("CONFLICT", "Tên đăng nhập đã được sử dụng.", {
      username: "Tên đăng nhập đã được sử dụng.",
    });
  }

  const passwordHash = await hashPassword(input.password);

  let created: { id: string; code: string; submittedAt: Date } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    try {
      const [row] = await db
        .insert(memberApplications)
        .values({
          code: generatePublicCode("HS"),
          username: input.username,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone,
          zaloPhone: input.zaloPhone,
          zaloName: input.zaloName,
          contactEmail: input.contactEmail,
          department: input.department,
          skills: input.skills,
          otherSkills: input.otherSkills,
          capcutExperience: input.capcutExperience,
          availability: input.availability,
          reason: input.reason,
          introduction: input.introduction,
        })
        .returning({
          id: memberApplications.id,
          code: memberApplications.code,
          submittedAt: memberApplications.submittedAt,
        });
      created = row;
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 4) {
        if (isUniqueViolation(error)) throw new AppError("CONFLICT", "Tên đăng nhập đã được sử dụng.");
        throw error;
      }
    }
  }
  if (!created) throw new AppError("INTERNAL_ERROR", "Không tạo được mã hồ sơ. Hãy thử lại.");

  await db.insert(memberApplicationEvents).values({
    applicationId: created.id,
    toStatus: "PENDING_APPROVAL",
    message: "Hồ sơ đã được gửi thành công.",
  });
  try {
    await notifyAdmins({
      type: "application.created",
      title: "Hồ sơ đăng ký mới",
      body: `${input.fullName} vừa gửi hồ sơ tham gia.`,
      link: "/admin/applications",
    });
  } catch (error) {
    console.error("[applications] could not notify admins", error);
  }
  await writeAudit({
    actorId: null,
    action: "application.submitted",
    targetType: "application",
    targetId: created.id,
    meta: { code: created.code },
  });
  await emit("application.updated", { id: created.id });

  return { code: created.code, status: "PENDING_APPROVAL" as const, submittedAt: created.submittedAt };
}

export async function lookupApplication(input: { code: string; password: string }) {
  const application = await findApplicationByCredentials(input.code, input.password);
  const events = await db
    .select({
      id: memberApplicationEvents.id,
      fromStatus: memberApplicationEvents.fromStatus,
      toStatus: memberApplicationEvents.toStatus,
      message: memberApplicationEvents.message,
      createdAt: memberApplicationEvents.createdAt,
    })
    .from(memberApplicationEvents)
    .where(eq(memberApplicationEvents.applicationId, application.id))
    .orderBy(asc(memberApplicationEvents.createdAt));

  return {
    id: application.id,
    code: application.code,
    username: application.username,
    fullName: application.fullName,
    phone: application.phone,
    zaloPhone: application.zaloPhone,
    zaloName: application.zaloName,
    contactEmail: application.contactEmail,
    department: application.department,
    skills: application.skills,
    otherSkills: application.otherSkills,
    capcutExperience: application.capcutExperience,
    availability: application.availability,
    reason: application.reason,
    introduction: application.introduction,
    status: application.status,
    adminMessage: application.adminMessage,
    requestedFields: requestedFieldList(application.requestedFields),
    submittedAt: application.submittedAt,
    reviewedAt: application.reviewedAt,
    updatedAt: application.updatedAt,
    events,
  };
}

export async function updateApplication(input: UpdateApplicationInput) {
  const application = await findApplicationByCredentials(input.code, input.password);
  if (application.status !== "NEED_MORE_INFO") {
    throw new AppError("FORBIDDEN", "Hồ sơ không ở trạng thái cần bổ sung thông tin.");
  }

  const requested = requestedFieldList(application.requestedFields);
  if (requested.length === 0) throw new AppError("CONFLICT", "Hồ sơ chưa có thông tin cần bổ sung.");

  const patch: Partial<typeof memberApplications.$inferInsert> = {};
  const value = (field: ApplicationUpdateField) => input[field];

  for (const field of requested) {
    if (field === "skills") {
      if (input.skills === undefined)
        throw new AppError("VALIDATION_ERROR", undefined, { skills: "Hãy chọn kỹ năng." });
      patch.skills = input.skills;
      continue;
    }
    const next = value(field);
    if (next === undefined) {
      throw new AppError("VALIDATION_ERROR", undefined, { [field]: "Thông tin này cần được bổ sung." });
    }
    if (typeof next !== "string") {
      throw new AppError("VALIDATION_ERROR", undefined, { [field]: "Thông tin này chưa hợp lệ." });
    }
    patch[field] = next;
  }

  const [updated] = await db
    .update(memberApplications)
    .set({
      ...patch,
      status: "UNDER_REVIEW",
      adminMessage: "",
      requestedFields: [],
      reviewedBy: null,
      reviewedAt: null,
      updatedAt: new Date(),
    })
    .where(and(eq(memberApplications.id, application.id), eq(memberApplications.status, "NEED_MORE_INFO")))
    .returning({ id: memberApplications.id, code: memberApplications.code });

  if (!updated) throw new AppError("CONFLICT", "Hồ sơ vừa được thay đổi. Hãy tra cứu lại.");

  await db.insert(memberApplicationEvents).values({
    applicationId: application.id,
    fromStatus: "NEED_MORE_INFO",
    toStatus: "UNDER_REVIEW",
    message: "Người đăng ký đã bổ sung thông tin.",
  });
  try {
    await notifyAdmins({
      type: "application.updated",
      title: "Hồ sơ đã bổ sung thông tin",
      body: `Hồ sơ ${application.code} đã được cập nhật và cần xem xét lại.`,
      link: "/admin/applications",
    });
  } catch (error) {
    console.error("[applications] could not notify admins", error);
  }
  await writeAudit({
    actorId: null,
    action: "application.status_changed",
    targetType: "application",
    targetId: application.id,
    meta: { event: "applicant_updated", fields: requested },
  });
  await emit("application.updated", { id: application.id });

  return { code: updated.code, status: "UNDER_REVIEW" as const };
}

export async function listApplicationsForAdmin(input: { status: "all" | MemberApplicationStatus; q: string }) {
  const conditions = [];
  if (input.status !== "all") conditions.push(eq(memberApplications.status, input.status));
  if (input.q) {
    const pattern = `%${escapeLike(input.q)}%`;
    conditions.push(
      or(
        ilike(memberApplications.code, pattern),
        ilike(memberApplications.fullName, pattern),
        ilike(memberApplications.username, pattern),
        ilike(memberApplications.phone, pattern),
        ilike(memberApplications.contactEmail, pattern),
      ),
    );
  }

  return db
    .select({
      id: memberApplications.id,
      code: memberApplications.code,
      fullName: memberApplications.fullName,
      username: memberApplications.username,
      phone: memberApplications.phone,
      department: memberApplications.department,
      status: memberApplications.status,
      submittedAt: memberApplications.submittedAt,
      updatedAt: memberApplications.updatedAt,
    })
    .from(memberApplications)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(memberApplications.submittedAt))
    .limit(300);
}

export async function getApplicationForAdmin(id: string) {
  const [application] = await db
    .select(SAFE_COLUMNS)
    .from(memberApplications)
    .where(eq(memberApplications.id, id))
    .limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");

  const events = await db
    .select({
      id: memberApplicationEvents.id,
      fromStatus: memberApplicationEvents.fromStatus,
      toStatus: memberApplicationEvents.toStatus,
      message: memberApplicationEvents.message,
      createdAt: memberApplicationEvents.createdAt,
      actorName: users.name,
    })
    .from(memberApplicationEvents)
    .leftJoin(users, eq(users.id, memberApplicationEvents.actorId))
    .where(eq(memberApplicationEvents.applicationId, id))
    .orderBy(asc(memberApplicationEvents.createdAt));

  const [note] = await db
    .select({ internalNote: memberApplications.internalNote })
    .from(memberApplications)
    .where(eq(memberApplications.id, id))
    .limit(1);

  return {
    ...application,
    requestedFields: requestedFieldList(application.requestedFields),
    internalNote: note?.internalNote ?? "",
    events,
  };
}

export async function startApplicationReview(actor: SessionUser, id: string) {
  const [application] = await db
    .select({ id: memberApplications.id, status: memberApplications.status, code: memberApplications.code })
    .from(memberApplications)
    .where(eq(memberApplications.id, id))
    .limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  if (application.status !== "PENDING_APPROVAL") {
    throw new AppError("CONFLICT", "Hồ sơ không còn ở trạng thái chờ duyệt.");
  }

  const [updated] = await db
    .update(memberApplications)
    .set({ status: "UNDER_REVIEW", reviewedBy: actor.id, reviewedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(memberApplications.id, id), eq(memberApplications.status, "PENDING_APPROVAL")))
    .returning({ id: memberApplications.id });
  if (!updated) throw new AppError("CONFLICT", "Hồ sơ vừa được thay đổi. Hãy tải lại.");

  await db.insert(memberApplicationEvents).values({
    applicationId: id,
    fromStatus: "PENDING_APPROVAL",
    toStatus: "UNDER_REVIEW",
    message: "Ban quản trị đã bắt đầu xem xét hồ sơ.",
    actorId: actor.id,
  });
  await writeAudit({
    actorId: actor.id,
    action: "application.reviewed",
    targetType: "application",
    targetId: id,
    meta: { code: application.code, to: "UNDER_REVIEW" },
  });
  await emit("application.updated", { id });
  return { id, status: "UNDER_REVIEW" as const };
}

export async function approveApplication(actor: SessionUser, id: string, message: string) {
  const [application] = await db.select().from(memberApplications).where(eq(memberApplications.id, id)).limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  if (application.status === "APPROVED") {
    if (application.userId) return { id, userId: application.userId, status: "APPROVED" as const };
    throw new AppError("CONFLICT", "Hồ sơ đã duyệt nhưng tài khoản không còn tồn tại.");
  }
  if (application.status === "REJECTED") throw new AppError("CONFLICT", "Hồ sơ đã bị từ chối trước đó.");

  const [usernameTaken, otherApplication] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.username, application.username)).limit(1),
    db
      .select({ id: memberApplications.id })
      .from(memberApplications)
      .where(and(eq(memberApplications.username, application.username), ne(memberApplications.id, id)))
      .limit(1),
  ]);
  if (usernameTaken.length > 0 || otherApplication.length > 0) {
    throw new AppError("CONFLICT", "Tên đăng nhập đã được sử dụng. Hãy liên hệ người đăng ký để đổi tên.");
  }

  const ctx = await auth.$context;
  let createdUserId: string | null = null;
  try {
    const created = await ctx.internalAdapter.createUser(
      {
        email: toSyntheticEmail(application.username),
        name: application.fullName,
        username: application.username,
        displayUsername: application.username,
        role: "member",
        status: "active",
        phone: application.phone,
        contactEmail: application.contactEmail,
        mustChangePassword: false,
        mustCompleteProfile: false,
      },
      { method: "admin" },
    );
    createdUserId = created.id;
    await ctx.internalAdapter.createAccount({
      userId: created.id,
      providerId: "credential",
      accountId: created.id,
      password: application.passwordHash,
    });
  } catch (error) {
    if (createdUserId) {
      try {
        await ctx.internalAdapter.deleteUser(createdUserId);
      } catch (deleteError) {
        console.error("[applications] could not roll back user", deleteError);
      }
    }
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", "Tên đăng nhập đã được sử dụng.");
    throw error;
  }

  const finalMessage =
    message || "Hồ sơ của bạn đã được duyệt. Bạn có thể đăng nhập bằng tên đăng nhập và mật khẩu đã đặt.";
  const [updated] = await db
    .update(memberApplications)
    .set({
      status: "APPROVED",
      userId: createdUserId,
      adminMessage: finalMessage,
      requestedFields: [],
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(memberApplications.id, id))
    .returning({ id: memberApplications.id });
  if (!updated) throw new AppError("INTERNAL_ERROR", "Không cập nhật được hồ sơ.");

  await db.insert(memberApplicationEvents).values({
    applicationId: id,
    fromStatus: application.status,
    toStatus: "APPROVED",
    message: finalMessage,
    actorId: actor.id,
  });
  await notifyUsers([createdUserId], {
    type: "application.approved",
    title: "Hồ sơ đã được duyệt",
    body: "Chào mừng bạn đến với Agency Quang Phúc. Bạn có thể đăng nhập ngay.",
    link: "/overview",
  });
  await writeAudit({
    actorId: actor.id,
    action: "application.approved",
    targetType: "application",
    targetId: id,
    meta: { code: application.code, userId: createdUserId, username: application.username },
  });
  await emit("application.updated", { id });
  await emit("member.updated", { id: createdUserId });

  return { id, userId: createdUserId, status: "APPROVED" as const };
}

export async function rejectApplication(actor: SessionUser, id: string, message: string) {
  const [application] = await db
    .select({ id: memberApplications.id, code: memberApplications.code, status: memberApplications.status })
    .from(memberApplications)
    .where(eq(memberApplications.id, id))
    .limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  if (application.status === "APPROVED") throw new AppError("CONFLICT", "Hồ sơ đã được duyệt, không thể từ chối.");
  if (application.status === "REJECTED") throw new AppError("CONFLICT", "Hồ sơ đã bị từ chối trước đó.");

  const [updated] = await db
    .update(memberApplications)
    .set({
      status: "REJECTED",
      adminMessage: message,
      requestedFields: [],
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(memberApplications.id, id), ne(memberApplications.status, "APPROVED")))
    .returning({ id: memberApplications.id });
  if (!updated) throw new AppError("CONFLICT", "Hồ sơ vừa được thay đổi. Hãy tải lại.");

  await db.insert(memberApplicationEvents).values({
    applicationId: id,
    fromStatus: application.status,
    toStatus: "REJECTED",
    message,
    actorId: actor.id,
  });
  await writeAudit({
    actorId: actor.id,
    action: "application.rejected",
    targetType: "application",
    targetId: id,
    meta: { code: application.code },
  });
  await emit("application.updated", { id });
  return { id, status: "REJECTED" as const };
}

export async function requestApplicationInfo(
  actor: SessionUser,
  id: string,
  requestedFields: ApplicationUpdateField[],
  message: string,
) {
  const [application] = await db
    .select({ id: memberApplications.id, code: memberApplications.code, status: memberApplications.status })
    .from(memberApplications)
    .where(eq(memberApplications.id, id))
    .limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  if (application.status === "APPROVED" || application.status === "REJECTED") {
    throw new AppError("CONFLICT", "Hồ sơ đã kết thúc, không thể yêu cầu bổ sung.");
  }

  const fields = [...new Set(requestedFields)];
  const [updated] = await db
    .update(memberApplications)
    .set({
      status: "NEED_MORE_INFO",
      adminMessage: message,
      requestedFields: fields,
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(memberApplications.id, id), ne(memberApplications.status, "APPROVED")))
    .returning({ id: memberApplications.id });
  if (!updated) throw new AppError("CONFLICT", "Hồ sơ vừa được thay đổi. Hãy tải lại.");

  await db.insert(memberApplicationEvents).values({
    applicationId: id,
    fromStatus: application.status,
    toStatus: "NEED_MORE_INFO",
    message,
    actorId: actor.id,
  });
  await writeAudit({
    actorId: actor.id,
    action: "application.info_requested",
    targetType: "application",
    targetId: id,
    meta: { code: application.code, fields },
  });
  await emit("application.updated", { id });
  return { id, status: "NEED_MORE_INFO" as const };
}

export async function updateApplicationNote(actor: SessionUser, id: string, internalNote: string) {
  const result = await db
    .update(memberApplications)
    .set({ internalNote, updatedAt: new Date() })
    .where(eq(memberApplications.id, id))
    .returning({ id: memberApplications.id });
  if (result.length === 0) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  await writeAudit({
    actorId: actor.id,
    action: "application.note_updated",
    targetType: "application",
    targetId: id,
  });
  await emit("application.updated", { id });
  return { id };
}
