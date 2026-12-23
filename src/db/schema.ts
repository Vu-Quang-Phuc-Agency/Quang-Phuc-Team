/**
 * 🔒 Source of truth for all data shapes (docs/04-architecture.md §4).
 * TS keys are camelCase; columns become snake_case via `casing: "snake_case"`.
 * Change the schema only through migrations: `pnpm db:generate` → `pnpm db:migrate`.
 */
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (value) => Buffer.from(value),
  fromDriver: (value) => new Uint8Array(value),
});

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const userRole = pgEnum("user_role", ["owner", "admin", "member"]);
export const userStatus = pgEnum("user_status", ["active", "paused", "left"]);

/* ---------- Auth (shape required by Better Auth + username/admin plugins) ---------- */

export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    // Better Auth requires an email; we store a synthetic one (<username>@qpteam.local).
    email: text().notNull().unique(),
    emailVerified: boolean().notNull().default(false),
    image: text(),
    username: text().unique(),
    displayUsername: text(),
    role: userRole().notNull().default("member"),
    banned: boolean().default(false),
    banReason: text(),
    banExpires: timestamp({ withTimezone: true }),
    // Project fields
    phone: text(),
    contactEmail: text(),
    facebookUrl: text(),
    capcutId: text(),
    status: userStatus().notNull().default("active"),
    joinedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    mustChangePassword: boolean().notNull().default(true),
    mustCompleteProfile: boolean().notNull().default(false),
    adminNote: text(),
    lastSeenAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    // /api/files looks avatars up by URL; lists filter by status and sort by presence/join date.
    index("users_image_idx").on(t.image),
    index("users_status_idx").on(t.status),
    index("users_last_seen_idx").on(t.lastSeenAt),
    index("users_deleted_idx").on(t.deletedAt),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid().primaryKey().defaultRandom(),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    impersonatedBy: text(),
    ...timestamps,
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid().primaryKey().defaultRandom(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    ...timestamps,
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/* ---------- Project tables ---------- */

export const tiktokChannels = pgTable(
  "tiktok_channels",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    username: text().notNull(),
    url: text().notNull(),
    isPrimary: boolean().notNull().default(false),
    displayName: text(),
    avatarUrl: text(),
    bio: text(),
    isVerified: boolean(),
    followerCount: integer(),
    followingCount: integer(),
    likeCount: integer(),
    videoCount: integer(),
    profileSyncedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("tiktok_channels_user_id_idx").on(t.userId),
    uniqueIndex("tiktok_channels_user_username_uq").on(t.userId, t.username),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid().primaryKey().defaultRandom(),
    actorId: uuid().references(() => users.id, { onDelete: "set null" }),
    action: text().notNull(),
    targetType: text().notNull(),
    targetId: text().notNull(),
    meta: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_target_idx").on(t.targetType, t.targetId),
    index("audit_logs_created_at_idx").on(t.createdAt),
  ],
);

export const downloadKind = pgEnum("download_kind", ["video", "audio", "image"]);
export const downloadStatus = pgEnum("download_status", ["ok", "failed"]);

export const downloads = pgTable(
  "downloads",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sourceUrl: text().notNull(),
    kind: downloadKind().notNull(),
    title: text().notNull().default(""),
    author: text().notNull().default(""),
    status: downloadStatus().notNull(),
    error: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("downloads_user_created_idx").on(t.userId, t.createdAt),
    index("downloads_created_idx").on(t.createdAt),
  ],
);

/* ---------- Skill library (Sprint 3) & learning path (Sprint 4) ---------- */

export const fileKind = pgEnum("file_kind", ["image", "video", "document"]);
export const skillStatus = pgEnum("skill_status", ["draft", "published"]);
export const skillDifficulty = pgEnum("skill_difficulty", ["basic", "intermediate", "advanced"]);
export const skillVideoKind = pgEnum("skill_video_kind", ["upload", "embed"]);
export const learningStatus = pgEnum("learning_status", ["saved", "completed"]);

export const files = pgTable(
  "files",
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: fileKind().notNull(),
    mime: text().notNull(),
    sizeBytes: integer().notNull(),
    storageKey: text().notNull().unique(),
    originalName: text().notNull(),
    uploadedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_uploaded_by_idx").on(t.uploadedBy)],
);

export const fileBlobs = pgTable("file_blobs", {
  key: text().primaryKey(),
  data: bytea().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const levels = pgTable("levels", {
  id: uuid().primaryKey().defaultRandom(),
  number: integer().notNull().unique(),
  name: text().notNull(),
  description: text().notNull().default(""),
  sortOrder: integer().notNull().default(0),
  ...timestamps,
});

export const skills = pgTable(
  "skills",
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    title: text().notNull(),
    summary: text().notNull().default(""),
    coverFileId: uuid().references(() => files.id, { onDelete: "set null" }),
    videoKind: skillVideoKind(),
    videoFileId: uuid().references(() => files.id, { onDelete: "set null" }),
    videoEmbedUrl: text(),
    difficulty: skillDifficulty().notNull().default("basic"),
    durationMin: integer().notNull().default(0),
    levelId: uuid().references(() => levels.id, { onDelete: "set null" }),
    isRequired: boolean().notNull().default(false),
    capcutTemplateUrl: text(),
    tags: text().array().notNull().default([]),
    status: skillStatus().notNull().default("draft"),
    authorId: uuid().references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("skills_status_published_idx").on(t.status, t.publishedAt),
    index("skills_level_status_idx").on(t.levelId, t.status),
    index("skills_author_idx").on(t.authorId),
    index("skills_cover_file_idx").on(t.coverFileId),
    index("skills_video_file_idx").on(t.videoFileId),
  ],
);

export const skillSteps = pgTable(
  "skill_steps",
  {
    id: uuid().primaryKey().defaultRandom(),
    skillId: uuid()
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    title: text().notNull(),
    body: text().notNull().default(""),
    mediaFileId: uuid().references(() => files.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("skill_steps_skill_idx").on(t.skillId, t.position),
    index("skill_steps_media_file_idx").on(t.mediaFileId),
  ],
);

export const skillAttachments = pgTable(
  "skill_attachments",
  {
    id: uuid().primaryKey().defaultRandom(),
    skillId: uuid()
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    fileId: uuid()
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    label: text().notNull(),
    ...timestamps,
  },
  (t) => [index("skill_attachments_skill_idx").on(t.skillId), index("skill_attachments_file_idx").on(t.fileId)],
);

export const learningProgress = pgTable(
  "learning_progress",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skillId: uuid()
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    status: learningStatus().notNull(),
    completedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.skillId] }), index("learning_progress_skill_idx").on(t.skillId)],
);

/* ---------- Trend radar (Sprint 5) ---------- */

export const trendType = pgEnum("trend_type", ["capcut_edit", "sound"]);
export const trendStatus = pgEnum("trend_status", ["pending", "published", "rejected"]);

export const trendItems = pgTable(
  "trend_items",
  {
    id: uuid().primaryKey().defaultRandom(),
    type: trendType().notNull(),
    source: text().notNull(),
    url: text().notNull().unique(),
    title: text().notNull().default(""),
    coverUrl: text(),
    author: text().notNull().default(""),
    soundName: text(),
    viewCount: integer(),
    useCount: integer(),
    heatScore: integer().notNull().default(0),
    status: trendStatus().notNull().default("pending"),
    isPinned: boolean().notNull().default(false),
    note: text().notNull().default(""),
    skillId: uuid().references(() => skills.id, { onDelete: "set null" }),
    addedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    firstSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("trend_items_type_status_idx").on(t.type, t.status, t.firstSeenAt),
    index("trend_items_status_first_seen_idx").on(t.status, t.firstSeenAt),
    index("trend_items_skill_idx").on(t.skillId),
    index("trend_items_added_by_idx").on(t.addedBy),
  ],
);

export const trendSnapshots = pgTable(
  "trend_snapshots",
  {
    id: uuid().primaryKey().defaultRandom(),
    trendId: uuid()
      .notNull()
      .references(() => trendItems.id, { onDelete: "cascade" }),
    viewCount: integer(),
    useCount: integer(),
    capturedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("trend_snapshots_trend_idx").on(t.trendId, t.capturedAt)],
);

export const trendRuns = pgTable("trend_runs", {
  id: uuid().primaryKey().defaultRandom(),
  source: text().notNull(),
  startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp({ withTimezone: true }),
  ok: boolean().notNull().default(false),
  foundCount: integer().notNull().default(0),
  newCount: integer().notNull().default(0),
  error: text(),
});

export const savedTrends = pgTable(
  "saved_trends",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trendId: uuid()
      .notNull()
      .references(() => trendItems.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.trendId] }), index("saved_trends_trend_idx").on(t.trendId)],
);

/* ---------- Video tasks / approval workflow (giai đoạn 2) ---------- */

export const videoTaskStatus = pgEnum("video_task_status", [
  "assigned",
  "in_progress",
  "submitted",
  "approved",
  "rejected",
  "cancelled",
]);

export const videoTasks = pgTable(
  "video_tasks",
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    brief: text().notNull().default(""),
    assigneeId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    trendId: uuid().references(() => trendItems.id, { onDelete: "set null" }),
    referenceUrl: text(),
    dueAt: timestamp({ withTimezone: true }),
    status: videoTaskStatus().notNull().default("assigned"),
    submissionUrl: text(),
    submissionNote: text().notNull().default(""),
    submittedAt: timestamp({ withTimezone: true }),
    reviewNote: text().notNull().default(""),
    reviewedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("video_tasks_assignee_status_idx").on(t.assigneeId, t.status, t.createdAt),
    index("video_tasks_status_submitted_idx").on(t.status, t.submittedAt),
    index("video_tasks_status_created_idx").on(t.status, t.createdAt),
    index("video_tasks_trend_idx").on(t.trendId),
    index("video_tasks_assigned_by_idx").on(t.assignedBy),
    index("video_tasks_reviewed_by_idx").on(t.reviewedBy),
  ],
);

/* ---------- Creator content library (MVP 2026-12-11) ---------- */

export const contentStatus = pgEnum("content_status", ["draft", "published", "hidden"]);
export const guideVideoKind = pgEnum("guide_video_kind", ["upload", "embed"]);
export const materialFitMode = pgEnum("material_fit_mode", ["crop", "fit"]);
export const materialCategory = pgEnum("material_category", ["person", "scenery"]);
export const articleCategory = pgEnum("article_category", ["policy", "knowledge", "faq", "other"]);
export const reportTargetType = pgEnum("report_target_type", ["guide", "material", "article", "skill", "other"]);
export const reportStatus = pgEnum("report_status", ["open", "resolved"]);

export const guides = pgTable(
  "guides",
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    description: text().notNull().default(""),
    thumbnailFileId: uuid().references(() => files.id, { onDelete: "set null" }),
    videoKind: guideVideoKind().notNull().default("upload"),
    videoFileId: uuid().references(() => files.id, { onDelete: "set null" }),
    videoEmbedUrl: text(),
    status: contentStatus().notNull().default("draft"),
    isPinned: boolean().notNull().default(false),
    authorId: uuid().references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("guides_status_published_idx").on(t.status, t.publishedAt),
    index("guides_pinned_idx").on(t.isPinned),
    index("guides_author_idx").on(t.authorId),
    index("guides_thumbnail_file_idx").on(t.thumbnailFileId),
    index("guides_video_file_idx").on(t.videoFileId),
    index("guides_deleted_idx").on(t.deletedAt),
  ],
);

export const materials = pgTable(
  "materials",
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    description: text().notNull().default(""),
    originalFileId: uuid()
      .notNull()
      .references(() => files.id),
    processedFileId: uuid()
      .notNull()
      .references(() => files.id),
    category: materialCategory().notNull().default("person"),
    fitMode: materialFitMode().notNull().default("crop"),
    cropPosition: integer().notNull().default(50),
    originalWidth: integer().notNull().default(0),
    originalHeight: integer().notNull().default(0),
    processedWidth: integer().notNull().default(1080),
    processedHeight: integer().notNull().default(1920),
    status: contentStatus().notNull().default("draft"),
    isPinned: boolean().notNull().default(false),
    sourceKey: text(),
    uploadedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("materials_status_published_idx").on(t.status, t.publishedAt),
    index("materials_category_status_published_idx").on(t.category, t.status, t.publishedAt),
    index("materials_pinned_idx").on(t.isPinned),
    index("materials_uploaded_by_idx").on(t.uploadedBy),
    index("materials_original_file_idx").on(t.originalFileId),
    index("materials_processed_file_idx").on(t.processedFileId),
    index("materials_deleted_idx").on(t.deletedAt),
    uniqueIndex("materials_source_key_uq").on(t.sourceKey),
  ],
);

export const articles = pgTable(
  "articles",
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    title: text().notNull(),
    summary: text().notNull().default(""),
    body: text().notNull().default(""),
    category: articleCategory().notNull().default("knowledge"),
    coverFileId: uuid().references(() => files.id, { onDelete: "set null" }),
    source: text().notNull().default(""),
    contentUpdatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    status: contentStatus().notNull().default("draft"),
    isPinned: boolean().notNull().default(false),
    authorId: uuid().references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("articles_status_published_idx").on(t.status, t.publishedAt),
    index("articles_pinned_idx").on(t.isPinned),
    index("articles_category_status_idx").on(t.category, t.status),
    index("articles_author_idx").on(t.authorId),
    index("articles_cover_file_idx").on(t.coverFileId),
    index("articles_deleted_idx").on(t.deletedAt),
  ],
);

export const articleAttachments = pgTable(
  "article_attachments",
  {
    id: uuid().primaryKey().defaultRandom(),
    articleId: uuid()
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    fileId: uuid()
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    label: text().notNull().default(""),
    position: integer().notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("article_attachments_article_idx").on(t.articleId, t.position),
    index("article_attachments_file_idx").on(t.fileId),
  ],
);

export const contentReports = pgTable(
  "content_reports",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: reportTargetType().notNull(),
    targetId: uuid(),
    targetTitle: text().notNull(),
    targetHref: text().notNull().default(""),
    message: text().notNull(),
    status: reportStatus().notNull().default("open"),
    resolutionNote: text().notNull().default(""),
    resolvedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("content_reports_status_created_idx").on(t.status, t.createdAt),
    index("content_reports_target_idx").on(t.targetType, t.targetId),
    index("content_reports_user_idx").on(t.userId),
  ],
);

/* ---------- Public member applications / feedback (/thongtin) ---------- */

export const memberApplicationStatus = pgEnum("member_application_status", [
  "PENDING_APPROVAL",
  "UNDER_REVIEW",
  "NEED_MORE_INFO",
  "APPROVED",
  "REJECTED",
]);

export const memberApplications = pgTable(
  "member_applications",
  {
    id: uuid().primaryKey().defaultRandom(),
    code: text().notNull().unique(),
    userId: uuid().references(() => users.id, { onDelete: "set null" }),
    username: text().notNull().unique(),
    passwordHash: text().notNull(),
    fullName: text().notNull(),
    phone: text().notNull(),
    zaloPhone: text().notNull(),
    zaloName: text().notNull(),
    contactEmail: text().notNull().default(""),
    capcutId: text().notNull().default(""),
    tiktok: text().notNull().default(""),
    department: text().notNull().default(""),
    skills: jsonb().$type<string[]>().notNull().default([]),
    otherSkills: text().notNull().default(""),
    capcutExperience: text().notNull().default(""),
    availability: text().notNull().default(""),
    reason: text().notNull().default(""),
    introduction: text().notNull().default(""),
    status: memberApplicationStatus().notNull().default("PENDING_APPROVAL"),
    adminMessage: text().notNull().default(""),
    requestedFields: jsonb().$type<string[]>().notNull().default([]),
    internalNote: text().notNull().default(""),
    reviewedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp({ withTimezone: true }),
    submittedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    index("member_applications_status_created_idx").on(t.status, t.createdAt),
    index("member_applications_username_idx").on(t.username),
    index("member_applications_phone_idx").on(t.phone),
    index("member_applications_user_idx").on(t.userId),
  ],
);

export const memberApplicationEvents = pgTable(
  "member_application_events",
  {
    id: uuid().primaryKey().defaultRandom(),
    applicationId: uuid()
      .notNull()
      .references(() => memberApplications.id, { onDelete: "cascade" }),
    fromStatus: memberApplicationStatus(),
    toStatus: memberApplicationStatus().notNull(),
    message: text().notNull().default(""),
    actorId: uuid().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("member_application_events_application_idx").on(t.applicationId, t.createdAt)],
);

export const feedbackStatus = pgEnum("feedback_status", ["new", "received", "in_progress", "resolved"]);
export const feedbackCategory = pgEnum("feedback_category", ["bug", "suggestion", "complaint", "support", "other"]);

export const feedbackSubmissions = pgTable(
  "feedback_submissions",
  {
    id: uuid().primaryKey().defaultRandom(),
    code: text().notNull().unique(),
    fullName: text().notNull(),
    contact: text().notNull(),
    title: text().notNull(),
    category: feedbackCategory().notNull().default("other"),
    content: text().notNull(),
    attachmentId: uuid().references(() => files.id, { onDelete: "set null" }),
    status: feedbackStatus().notNull().default("new"),
    adminNote: text().notNull().default(""),
    handledBy: uuid().references(() => users.id, { onDelete: "set null" }),
    handledAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("feedback_submissions_status_created_idx").on(t.status, t.createdAt),
    index("feedback_submissions_category_idx").on(t.category),
    index("feedback_submissions_handled_by_idx").on(t.handledBy),
    index("feedback_submissions_attachment_idx").on(t.attachmentId),
  ],
);

/* ---------- Notifications & settings (Sprint 6) ---------- */

export const notifications = pgTable(
  "notifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull(),
    title: text().notNull(),
    body: text().notNull().default(""),
    link: text(),
    readAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_created_idx").on(t.userId, t.createdAt)],
);

export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  ...timestamps,
});

export type UserRole = (typeof userRole.enumValues)[number];
export type UserStatus = (typeof userStatus.enumValues)[number];
export type VideoTaskStatus = (typeof videoTaskStatus.enumValues)[number];
export type ContentStatus = (typeof contentStatus.enumValues)[number];
export type GuideVideoKind = (typeof guideVideoKind.enumValues)[number];
export type MaterialFitMode = (typeof materialFitMode.enumValues)[number];
export type MaterialCategory = (typeof materialCategory.enumValues)[number];
export type ArticleCategory = (typeof articleCategory.enumValues)[number];
export type ReportTargetType = (typeof reportTargetType.enumValues)[number];
export type ReportStatus = (typeof reportStatus.enumValues)[number];
export type MemberApplicationStatus = (typeof memberApplicationStatus.enumValues)[number];
export type FeedbackStatus = (typeof feedbackStatus.enumValues)[number];
export type FeedbackCategory = (typeof feedbackCategory.enumValues)[number];

export const savedMaterials = pgTable(
  "saved_materials",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    materialId: uuid()
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.materialId] }), index("saved_materials_material_idx").on(t.materialId)],
);
