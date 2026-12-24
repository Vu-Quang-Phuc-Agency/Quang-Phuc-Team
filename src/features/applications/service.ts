import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, like, ne, or, sql } from "drizzle-orm";
import { auth, toSyntheticEmail, type SessionUser } from "@/lib/auth";
import { db } from "@/db";
import { memberApplicationEvents, memberApplications, users, type MemberApplicationStatus } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { getThongtinFormSettings } from "@/lib/form-settings";
import { notifyAdmins, notifyUsers } from "@/lib/notify";
import { generateTempPassword, hashPassword } from "@/lib/password";
import { generatePublicCode } from "@/lib/public-code";
import { emit } from "@/lib/realtime";
import { suggestUsername, usernameBase } from "@/lib/username";
import { applicationFieldValue } from "./format";
import {
  APPLICATION_FIELD_LABEL,
  APPLICATION_FIELDS,
  type ApplicationDetails,
  type CreateApplicationInput,
} from "./schemas";

const OPEN_STATUSES = ["PENDING_APPROVAL", "UNDER_REVIEW"] as const satisfies readonly MemberApplicationStatus[];

function isOpen(status: MemberApplicationStatus): boolean {
  return (OPEN_STATUSES as readonly MemberApplicationStatus[]).includes(status);
}

const DETAIL_COLUMNS = {
  fullName: memberApplications.fullName,
  phone: memberApplications.phone,
  capcutId: memberApplications.capcutId,
  capcutUid: memberApplications.capcutUid,
  birthDate: memberApplications.birthDate,
  region: memberApplications.region,
  contactEmail: memberApplications.contactEmail,
} as const;

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

/** Member phones saved before normalization may still contain spaces or +84. */
const normalizedUserPhone = sql<string>`regexp_replace(regexp_replace(coalesce(${users.phone}, ''), '[^0-9]', '', 'g'), '^(0084|84)', '0')`;

/** Which identity fields already belong to a member or to another open application. */
async function findTakenFields(details: { phone: string; capcutUid: string }, ignoreApplicationId?: string) {
  const [members, applications] = await Promise.all([
    db
      .select({ phone: normalizedUserPhone, capcutUid: users.capcutUid })
      .from(users)
      .where(
        and(
          isNull(users.deletedAt),
          or(eq(users.capcutUid, details.capcutUid), sql`${normalizedUserPhone} = ${details.phone}`),
        ),
      ),
    db
      .select({ phone: memberApplications.phone, capcutUid: memberApplications.capcutUid })
      .from(memberApplications)
      .where(
        and(
          inArray(memberApplications.status, [...OPEN_STATUSES]),
          or(eq(memberApplications.capcutUid, details.capcutUid), eq(memberApplications.phone, details.phone)),
          ignoreApplicationId ? ne(memberApplications.id, ignoreApplicationId) : undefined,
        ),
      ),
  ]);
  const matches = [...members, ...applications];
  return {
    phone: matches.some((row) => row.phone === details.phone),
    capcutUid: matches.some((row) => row.capcutUid === details.capcutUid),
  };
}

/** Admins may see exactly which field clashes; applicants only get the generic message. */
async function assertNotTakenForAdmin(details: { phone: string; capcutUid: string }, applicationId: string) {
  const taken = await findTakenFields(details, applicationId);
  if (!taken.phone && !taken.capcutUid) return;
  const fields: Record<string, string> = {};
  if (taken.phone) fields.phone = "Số điện thoại này đã thuộc thành viên hoặc hồ sơ khác.";
  if (taken.capcutUid) fields.capcutUid = "CapCut UID này đã thuộc thành viên hoặc hồ sơ khác.";
  throw new AppError("CONFLICT", Object.values(fields).join(" "), fields);
}

const PUBLIC_DUPLICATE_MESSAGE =
  "Số điện thoại hoặc CapCut UID này đã được dùng. Hãy kiểm tra lại hoặc liên hệ ban quản trị để được hỗ trợ.";

export async function submitApplication(input: CreateApplicationInput) {
  if (input.website) throw new AppError("VALIDATION_ERROR", "Không gửi được hồ sơ. Hãy thử lại.");

  const settings = await getThongtinFormSettings();
  if (!settings.registrationEnabled) {
    throw new AppError("FORBIDDEN", "Biểu mẫu đăng ký đang tạm đóng. Hãy liên hệ ban quản trị.");
  }

  const details = {
    fullName: input.fullName,
    phone: input.phone,
    capcutId: input.capcutId,
    capcutUid: input.capcutUid,
    birthDate: input.birthDate,
    region: input.region,
    contactEmail: input.contactEmail,
  };
  const assertNotTaken = async () => {
    const taken = await findTakenFields(details);
    if (taken.phone || taken.capcutUid) throw new AppError("CONFLICT", PUBLIC_DUPLICATE_MESSAGE);
  };
  await assertNotTaken();

  let created: { id: string; code: string; submittedAt: Date } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    try {
      const [row] = await db
        .insert(memberApplications)
        .values({ code: generatePublicCode("HS"), ...details })
        .returning({
          id: memberApplications.id,
          code: memberApplications.code,
          submittedAt: memberApplications.submittedAt,
        });
      created = row;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Either a concurrent duplicate (reported here) or a code collision (retried).
      await assertNotTaken();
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

export async function listApplicationsForAdmin(input: { status: "all" | MemberApplicationStatus; q: string }) {
  const conditions = [];
  if (input.status !== "all") conditions.push(eq(memberApplications.status, input.status));
  if (input.q) {
    const pattern = `%${escapeLike(input.q)}%`;
    conditions.push(
      or(
        ilike(memberApplications.code, pattern),
        ilike(memberApplications.fullName, pattern),
        ilike(memberApplications.phone, pattern),
        ilike(memberApplications.contactEmail, pattern),
        ilike(memberApplications.capcutId, pattern),
        ilike(memberApplications.capcutUid, pattern),
      ),
    );
  }

  return db
    .select({
      id: memberApplications.id,
      code: memberApplications.code,
      fullName: memberApplications.fullName,
      phone: memberApplications.phone,
      capcutId: memberApplications.capcutId,
      capcutUid: memberApplications.capcutUid,
      region: memberApplications.region,
      status: memberApplications.status,
      submittedAt: memberApplications.submittedAt,
      updatedAt: memberApplications.updatedAt,
    })
    .from(memberApplications)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(memberApplications.submittedAt))
    .limit(300);
}

/** First free username derived from the applicant's name; the admin can still change it. */
async function suggestFreeUsername(fullName: string): Promise<string> {
  const rows = await db
    .select({ username: users.username })
    .from(users)
    .where(like(users.username, `${escapeLike(usernameBase(fullName))}%`));
  return suggestUsername(fullName, new Set(rows.flatMap((row) => (row.username ? [row.username] : []))));
}

export async function getApplicationForAdmin(id: string) {
  const [application] = await db
    .select({
      id: memberApplications.id,
      code: memberApplications.code,
      userId: memberApplications.userId,
      ...DETAIL_COLUMNS,
      status: memberApplications.status,
      adminMessage: memberApplications.adminMessage,
      internalNote: memberApplications.internalNote,
      submittedAt: memberApplications.submittedAt,
      updatedAt: memberApplications.updatedAt,
      memberUsername: users.username,
    })
    .from(memberApplications)
    .leftJoin(users, eq(users.id, memberApplications.userId))
    .where(eq(memberApplications.id, id))
    .limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");

  const [events, suggestedUsername] = await Promise.all([
    db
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
      .orderBy(asc(memberApplicationEvents.createdAt)),
    isOpen(application.status) ? suggestFreeUsername(application.fullName) : null,
  ]);

  return { ...application, suggestedUsername, events };
}

/** Admin corrects an open application; every change is kept in its history. */
export async function updateApplicationDetails(actor: SessionUser, id: string, details: ApplicationDetails) {
  const [current] = await db
    .select({ code: memberApplications.code, status: memberApplications.status, ...DETAIL_COLUMNS })
    .from(memberApplications)
    .where(eq(memberApplications.id, id))
    .limit(1);
  if (!current) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  if (!isOpen(current.status)) throw new AppError("CONFLICT", "Hồ sơ đã xử lý xong, không sửa được nữa.");

  const changed = APPLICATION_FIELDS.filter((field) => current[field] !== details[field]);
  if (changed.length === 0) return { id };
  await assertNotTakenForAdmin(details, id);

  try {
    const [updated] = await db
      .update(memberApplications)
      .set({
        fullName: details.fullName,
        phone: details.phone,
        capcutId: details.capcutId,
        capcutUid: details.capcutUid,
        birthDate: details.birthDate,
        region: details.region,
        contactEmail: details.contactEmail,
        updatedAt: new Date(),
      })
      .where(and(eq(memberApplications.id, id), eq(memberApplications.status, current.status)))
      .returning({ id: memberApplications.id });
    if (!updated) throw new AppError("CONFLICT", "Hồ sơ vừa được thay đổi. Hãy tải lại.");
  } catch (error) {
    if (isUniqueViolation(error)) await assertNotTakenForAdmin(details, id);
    throw error;
  }

  await db.insert(memberApplicationEvents).values({
    applicationId: id,
    fromStatus: current.status,
    toStatus: current.status,
    message: changed
      .map(
        (field) =>
          `Sửa ${APPLICATION_FIELD_LABEL[field]}: ${applicationFieldValue(field, current)} → ${applicationFieldValue(field, details)}`,
      )
      .join("\n"),
    actorId: actor.id,
  });
  await writeAudit({
    actorId: actor.id,
    action: "application.details_updated",
    targetType: "application",
    targetId: id,
    meta: { code: current.code, fields: changed },
  });
  await emit("application.updated", { id });
  return { id };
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

/**
 * Creates the member account from an application. The temporary password is returned once
 * and must never reach the database, the audit log or the server log.
 */
export async function approveApplication(actor: SessionUser, id: string, username: string) {
  const [application] = await db.select().from(memberApplications).where(eq(memberApplications.id, id)).limit(1);
  if (!application) throw new AppError("NOT_FOUND", "Không tìm thấy hồ sơ.");
  if (application.status === "APPROVED") throw new AppError("CONFLICT", "Hồ sơ đã được duyệt trước đó.");
  if (application.status === "REJECTED") throw new AppError("CONFLICT", "Hồ sơ đã bị từ chối trước đó.");

  const usernameTaken = () =>
    new AppError("CONFLICT", "Tên đăng nhập này đã được dùng.", { username: "Tên đăng nhập này đã được dùng." });
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (existing) throw usernameTaken();
  await assertNotTakenForAdmin(application, id);

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  const ctx = await auth.$context;
  let createdUserId: string | null = null;
  try {
    const created = await ctx.internalAdapter.createUser(
      {
        email: toSyntheticEmail(username),
        emailVerified: true,
        name: application.fullName,
        username,
        displayUsername: username,
        role: "member",
        status: "active",
        phone: application.phone,
        contactEmail: application.contactEmail,
        capcutId: application.capcutId,
        capcutUid: application.capcutUid,
        birthDate: application.birthDate,
        region: application.region,
        mustChangePassword: true,
        mustCompleteProfile: false,
      },
      { method: "admin" },
    );
    createdUserId = created.id;
    await ctx.internalAdapter.linkAccount({
      userId: created.id,
      providerId: "credential",
      accountId: created.id,
      password: passwordHash,
    });
    const [updated] = await db
      .update(memberApplications)
      .set({
        status: "APPROVED",
        userId: created.id,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(memberApplications.id, id), inArray(memberApplications.status, [...OPEN_STATUSES])))
      .returning({ id: memberApplications.id });
    if (!updated) throw new AppError("CONFLICT", "Hồ sơ vừa được thay đổi. Hãy tải lại.");
  } catch (error) {
    if (createdUserId) {
      try {
        await ctx.internalAdapter.deleteUser(createdUserId);
      } catch (deleteError) {
        console.error("[applications] could not roll back user", deleteError);
      }
    }
    if (isUniqueViolation(error)) {
      await assertNotTakenForAdmin(application, id);
      throw usernameTaken();
    }
    throw error;
  }

  await db.insert(memberApplicationEvents).values({
    applicationId: id,
    fromStatus: application.status,
    toStatus: "APPROVED",
    message: `Đã tạo tài khoản @${username}.`,
    actorId: actor.id,
  });
  await writeAudit({
    actorId: actor.id,
    action: "application.approved",
    targetType: "application",
    targetId: id,
    meta: { code: application.code, userId: createdUserId, username },
  });
  // The account exists now: a failed notification must not hide the one-time password.
  try {
    await notifyUsers([createdUserId], {
      type: "application.approved",
      title: "Hồ sơ đã được duyệt",
      body: "Chào mừng bạn đến với Agency Quang Phúc.",
      link: "/overview",
    });
    await emit("application.updated", { id });
    await emit("member.created", { id: createdUserId });
  } catch (error) {
    console.error("[applications] could not announce approval", error);
  }

  return { id, userId: createdUserId, username, tempPassword };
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
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(memberApplications.id, id), inArray(memberApplications.status, [...OPEN_STATUSES])))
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
