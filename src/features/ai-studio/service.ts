import "server-only";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { and, desc, eq, gte, isNotNull, lt, lte, sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { aiConversations, aiGenerations, aiMessages, type AiAspectRatio } from "@/db/schema";
import { generatePromptChatReply } from "@/lib/ai-chat";
import { generateAiImage, saveAiImageToDisk, type ReferenceImageInput } from "@/lib/ai-image";
import type { SessionUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getAiSettings } from "@/lib/settings";
import { temporaryVariantKey } from "@/lib/image-variants";
import { deleteStored, readStored } from "@/lib/storage";
import type { AiConversationItem, AiGenerationItem, AiMessageItem, AiStudioStatus } from "./types";

const VN_TZ = "Asia/Ho_Chi_Minh";
const MAX_CONTEXT_MESSAGES = 14;
const CHAT_RATE_LIMIT_MAX = 20;
const CHAT_RATE_LIMIT_WINDOW_MS = 60_000;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60_000;

/** Prevents a single user from launching overlapping image generations simultaneously. */
const inFlightImageUsers = new Set<string>();
let lastCleanupAt = 0;

function startOfTodayVietnam(now = new Date()): Date {
  const vnNow = toZonedTime(now, VN_TZ);
  const midnightVn = new Date(vnNow.getFullYear(), vnNow.getMonth(), vnNow.getDate(), 0, 0, 0, 0);
  return fromZonedTime(midnightVn, VN_TZ);
}

async function countImagesToday(userId: string): Promise<number> {
  const since = startOfTodayVietnam();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(aiGenerations)
    .where(and(eq(aiGenerations.userId, userId), eq(aiGenerations.status, "ok"), gte(aiGenerations.createdAt, since)));
  return row?.count ?? 0;
}

/** Lazily removes expired AI image files from VPS disk at most once every 6 hours. */
async function maybeCleanupExpiredImages(retentionDays: number): Promise<void> {
  const now = Date.now();
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return;
  lastCleanupAt = now;

  try {
    const cutoff = new Date(now - retentionDays * 24 * 60 * 60 * 1000);
    const expired = await db
      .select({ id: aiGenerations.id, storageKey: aiGenerations.storageKey })
      .from(aiGenerations)
      .where(and(isNotNull(aiGenerations.storageKey), lt(aiGenerations.createdAt, cutoff)))
      .limit(200);

    for (const row of expired) {
      if (row.storageKey) {
        await deleteStored(row.storageKey).catch(() => undefined);
        await deleteStored(temporaryVariantKey(row.id)).catch(() => undefined);
      }
      await db.update(aiGenerations).set({ storageKey: null }).where(eq(aiGenerations.id, row.id));
    }

    const expiredSamples = await db
      .select({ id: aiMessages.id, imageKeys: aiMessages.imageKeys })
      .from(aiMessages)
      .where(and(isNotNull(aiMessages.imageKeys), lt(aiMessages.createdAt, cutoff)))
      .limit(200);
    for (const row of expiredSamples) {
      await deleteSampleFiles(row.imageKeys);
      await db.update(aiMessages).set({ imageKeys: null }).where(eq(aiMessages.id, row.id));
    }
  } catch (error) {
    console.error("[ai-studio] cleanup failed", error);
  }
}

export async function getAiStudioStatus(user: SessionUser): Promise<AiStudioStatus> {
  const [config, usedToday] = await Promise.all([getAiSettings(), countImagesToday(user.id)]);
  const isAdmin = user.role === "admin";
  const chatConfigured = Boolean(
    config.groqApiKey.trim() || config.geminiApiKey.trim() || config.openrouterApiKey.trim(),
  );
  const imageConfigured =
    config.imageProvider === "gemini"
      ? Boolean(config.geminiApiKey.trim())
      : Boolean(config.cfAccountId.trim() && config.cfApiToken.trim());

  const remainingToday =
    isAdmin || config.dailyImageLimit === 0 ? null : Math.max(0, config.dailyImageLimit - usedToday);

  return {
    chatConfigured,
    imageConfigured,
    imageProvider: config.imageProvider,
    dailyLimit: config.dailyImageLimit,
    usedToday,
    remainingToday,
    retentionDays: config.retentionDays,
    isAdmin,
  };
}

export async function listMyConversations(userId: string, limit = 25): Promise<AiConversationItem[]> {
  return db
    .select({
      id: aiConversations.id,
      title: aiConversations.title,
      updatedAt: aiConversations.updatedAt,
    })
    .from(aiConversations)
    .where(eq(aiConversations.userId, userId))
    .orderBy(desc(aiConversations.updatedAt))
    .limit(limit);
}

export async function getConversationMessages(userId: string, conversationId: string): Promise<AiMessageItem[]> {
  const [conv] = await db
    .select({ id: aiConversations.id })
    .from(aiConversations)
    .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, userId)))
    .limit(1);
  if (!conv) throw new AppError("NOT_FOUND", "Không tìm thấy cuộc trò chuyện này.");

  const [rows, pictures] = await Promise.all([
    db
      .select({
        id: aiMessages.id,
        role: aiMessages.role,
        content: aiMessages.content,
        suggestedPrompt: aiMessages.suggestedPrompt,
        provider: aiMessages.provider,
        imageKeys: aiMessages.imageKeys,
        createdAt: aiMessages.createdAt,
      })
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(aiMessages.createdAt),
    db
      .select({ messageId: aiGenerations.messageId, ...GENERATION_COLUMNS })
      .from(aiGenerations)
      .where(
        and(
          eq(aiGenerations.conversationId, conversationId),
          eq(aiGenerations.userId, userId),
          eq(aiGenerations.status, "ok"),
          isNotNull(aiGenerations.storageKey),
          isNotNull(aiGenerations.messageId),
        ),
      )
      .orderBy(aiGenerations.createdAt),
  ]);

  const byMessage = new Map<string, AiGenerationItem[]>();
  for (const picture of pictures) {
    const list = byMessage.get(picture.messageId!) ?? [];
    list.push(toGenerationItem(picture));
    byMessage.set(picture.messageId!, list);
  }
  return rows.map(({ imageKeys, ...row }) => ({
    ...row,
    imageCount: imageKeys?.length ?? 0,
    generations: byMessage.get(row.id) ?? [],
  }));
}

const GENERATION_COLUMNS = {
  id: aiGenerations.id,
  prompt: aiGenerations.prompt,
  aspectRatio: aiGenerations.aspectRatio,
  provider: aiGenerations.provider,
  storageKey: aiGenerations.storageKey,
  createdAt: aiGenerations.createdAt,
};

function toGenerationItem(row: {
  id: string;
  prompt: string;
  aspectRatio: AiAspectRatio;
  provider: string;
  storageKey: string | null;
  createdAt: Date;
}): AiGenerationItem {
  return {
    id: row.id,
    prompt: row.prompt,
    aspectRatio: row.aspectRatio,
    provider: row.provider,
    hasFile: Boolean(row.storageKey),
    createdAt: row.createdAt,
  };
}

const MESSAGE_COLUMNS = {
  id: aiMessages.id,
  role: aiMessages.role,
  content: aiMessages.content,
  suggestedPrompt: aiMessages.suggestedPrompt,
  provider: aiMessages.provider,
  imageKeys: aiMessages.imageKeys,
  createdAt: aiMessages.createdAt,
};

function toMessageItem({
  imageKeys,
  ...row
}: Omit<AiMessageItem, "imageCount" | "generations"> & { imageKeys: string[] | null }): AiMessageItem {
  return { ...row, imageCount: imageKeys?.length ?? 0, generations: [] };
}

async function deleteSampleFiles(keys: string[] | null): Promise<void> {
  for (const key of keys ?? []) await deleteStored(key).catch(() => undefined);
}

/** Checks the picture really is one and makes it a small JPEG, so only safe files are kept and served. */
async function normalizeSample(image: { base64: string }): Promise<Buffer> {
  try {
    return await sharp(Buffer.from(image.base64, "base64"), { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Không đọc được ảnh mẫu. Hãy chọn ảnh JPG, PNG hoặc WebP.");
  }
}

export async function deleteConversation(userId: string, conversationId: string) {
  const samples = await db
    .select({ imageKeys: aiMessages.imageKeys })
    .from(aiMessages)
    .innerJoin(aiConversations, eq(aiConversations.id, aiMessages.conversationId))
    .where(
      and(
        eq(aiMessages.conversationId, conversationId),
        eq(aiConversations.userId, userId),
        isNotNull(aiMessages.imageKeys),
      ),
    );
  const removed = await db
    .delete(aiConversations)
    .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, userId)))
    .returning({ id: aiConversations.id });
  if (removed.length === 0) throw new AppError("NOT_FOUND", "Không tìm thấy cuộc trò chuyện để xóa.");
  for (const sample of samples) await deleteSampleFiles(sample.imageKeys);
  return { id: conversationId };
}

// Later turns only see this note; the picture itself is sent once, with the turn it came in.
const SAMPLE_NOTE = "(Kèm ảnh mẫu)";

function buildConversationTitle(firstMessage: string): string {
  const clean = firstMessage.replace(/\s+/g, " ").trim();
  return clean.length > 70 ? `${clean.slice(0, 67).trimEnd()}…` : clean;
}

export async function sendChatMessage(
  user: SessionUser,
  input: { conversationId?: string; message: string; images?: Array<{ base64: string; mimeType: string }> },
): Promise<{
  conversationId: string;
  title: string;
  userMessage: AiMessageItem;
  assistantMessage: AiMessageItem;
}> {
  const limit = consumeRateLimit(`ai-chat:${user.id}`, CHAT_RATE_LIMIT_MAX, CHAT_RATE_LIMIT_WINDOW_MS);
  if (!limit.allowed) {
    throw new AppError("RATE_LIMITED", "Bạn gửi tin nhắn quá nhanh. Vui lòng đợi một lát rồi thử lại.");
  }

  const config = await getAiSettings();
  let conversationId = input.conversationId;
  let title = "";
  let history: Array<{ role: "user" | "assistant"; content: string }> = [];

  if (conversationId) {
    const [existing] = await db
      .select({ id: aiConversations.id, title: aiConversations.title })
      .from(aiConversations)
      .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, user.id)))
      .limit(1);
    if (!existing) throw new AppError("NOT_FOUND", "Không tìm thấy cuộc trò chuyện này.");
    title = existing.title;

    const recent = await db
      .select({ role: aiMessages.role, content: aiMessages.content, imageKeys: aiMessages.imageKeys })
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(desc(aiMessages.createdAt))
      .limit(MAX_CONTEXT_MESSAGES - 1);
    history = recent
      .reverse()
      .map((m) => ({ role: m.role, content: m.imageKeys?.length ? `${m.content}\n${SAMPLE_NOTE}` : m.content }));
  }

  const samples = await Promise.all((input.images ?? []).map(normalizeSample));
  const reply = await generatePromptChatReply({
    messages: [
      ...history,
      {
        role: "user",
        content: input.message,
        images: samples.map((sample) => ({ base64: sample.toString("base64"), mimeType: "image/jpeg" })),
      },
    ],
    keys: {
      groqApiKey: config.groqApiKey,
      geminiApiKey: config.geminiApiKey,
      openrouterApiKey: config.openrouterApiKey,
    },
  });

  if (!conversationId) {
    title = buildConversationTitle(input.message);
    const [created] = await db.insert(aiConversations).values({ userId: user.id, title }).returning({
      id: aiConversations.id,
    });
    conversationId = created!.id;
  } else {
    await db.update(aiConversations).set({ updatedAt: new Date() }).where(eq(aiConversations.id, conversationId));
  }

  const imageKeys = samples.length
    ? await Promise.all(samples.map((bytes) => saveAiImageToDisk({ bytes, ext: "jpg" })))
    : null;
  const [userMessage] = await db
    .insert(aiMessages)
    .values({ conversationId, role: "user", content: input.message, imageKeys })
    .returning(MESSAGE_COLUMNS);

  const [assistantMessage] = await db
    .insert(aiMessages)
    .values({
      conversationId,
      role: "assistant",
      content: reply.content,
      suggestedPrompt: reply.suggestedPrompt,
      provider: reply.provider,
    })
    .returning(MESSAGE_COLUMNS);

  return {
    conversationId,
    title,
    userMessage: toMessageItem(userMessage!),
    assistantMessage: toMessageItem(assistantMessage!),
  };
}

export async function generateImageForUser(
  user: SessionUser,
  input: {
    prompt: string;
    aspectRatio: AiAspectRatio;
    messageId: string;
  },
): Promise<{ generation: AiGenerationItem; messageId: string; status: AiStudioStatus }> {
  if (inFlightImageUsers.has(user.id)) {
    throw new AppError("RATE_LIMITED", "Bạn đang có một ảnh đang được tạo. Hãy chờ ảnh hiện tại xong nhé.");
  }

  const config = await getAiSettings();
  const isAdmin = user.role === "admin";
  if (!isAdmin && config.dailyImageLimit > 0) {
    const usedToday = await countImagesToday(user.id);
    if (usedToday >= config.dailyImageLimit) {
      throw new AppError(
        "RATE_LIMITED",
        `Bạn đã dùng hết ${config.dailyImageLimit} lượt tạo ảnh hôm nay. Hạn mức sẽ mở lại lúc 00:00.`,
      );
    }
  }

  const [answer] = await db
    .select({ conversationId: aiMessages.conversationId, createdAt: aiMessages.createdAt })
    .from(aiMessages)
    .innerJoin(aiConversations, eq(aiConversations.id, aiMessages.conversationId))
    .where(and(eq(aiMessages.id, input.messageId), eq(aiConversations.userId, user.id)))
    .limit(1);
  if (!answer) throw new AppError("NOT_FOUND", "Không tìm thấy tin nhắn này. Hãy tải lại trang.");
  const conversationId = answer.conversationId;
  const referenceImage = await latestSampleBefore(conversationId, answer.createdAt);

  // Trigger background lazy cleanup without blocking this generation.
  void maybeCleanupExpiredImages(config.retentionDays);

  inFlightImageUsers.add(user.id);
  try {
    let storageKey: string;
    let mime: string;
    let provider: string;

    try {
      const result = await generateAiImage({
        prompt: input.prompt,
        aspectRatio: input.aspectRatio,
        provider: config.imageProvider,
        config: {
          cfAccountId: config.cfAccountId,
          cfApiToken: config.cfApiToken,
          geminiApiKey: config.geminiApiKey,
        },
        referenceImage,
      });
      storageKey = await saveAiImageToDisk(result);
      mime = result.mime;
      provider = result.provider;
    } catch (error) {
      await db.insert(aiGenerations).values({
        userId: user.id,
        conversationId,
        messageId: input.messageId,
        prompt: input.prompt,
        aspectRatio: input.aspectRatio,
        provider: config.imageProvider,
        status: "failed",
        error: error instanceof AppError ? error.code : "unknown",
      });
      throw error;
    }

    const [created] = await db
      .insert(aiGenerations)
      .values({
        userId: user.id,
        conversationId,
        messageId: input.messageId,
        prompt: input.prompt,
        aspectRatio: input.aspectRatio,
        provider,
        storageKey,
        mime,
        status: "ok",
      })
      .returning(GENERATION_COLUMNS);

    const status = await getAiStudioStatus(user);
    return { generation: toGenerationItem(created!), messageId: input.messageId, status };
  } finally {
    inFlightImageUsers.delete(user.id);
  }
}

export async function listMyGenerations(userId: string, limit = 24): Promise<AiGenerationItem[]> {
  const rows = await db
    .select(GENERATION_COLUMNS)
    .from(aiGenerations)
    .where(and(eq(aiGenerations.userId, userId), eq(aiGenerations.status, "ok"), isNotNull(aiGenerations.storageKey)))
    .orderBy(desc(aiGenerations.createdAt))
    .limit(limit);

  return rows.map(toGenerationItem);
}

/** The newest sample picture sent in this chat up to the given answer, ready to guide the drawing. */
async function latestSampleBefore(conversationId: string, until: Date): Promise<ReferenceImageInput | undefined> {
  const [row] = await db
    .select({ imageKeys: aiMessages.imageKeys })
    .from(aiMessages)
    .where(
      and(
        eq(aiMessages.conversationId, conversationId),
        isNotNull(aiMessages.imageKeys),
        lte(aiMessages.createdAt, until),
      ),
    )
    .orderBy(desc(aiMessages.createdAt))
    .limit(1);
  // The drawing tool takes one reference picture, so the first one of that message is used.
  const first = row?.imageKeys?.[0];
  if (!first) return undefined;
  const bytes = await readStored(first).catch(() => null);
  return bytes ? { base64: Buffer.from(bytes).toString("base64"), mimeType: "image/jpeg" } : undefined;
}

export async function getMessageImageForUser(user: SessionUser, messageId: string, index: number): Promise<string> {
  const [row] = await db
    .select({ imageKeys: aiMessages.imageKeys, userId: aiConversations.userId })
    .from(aiMessages)
    .innerJoin(aiConversations, eq(aiConversations.id, aiMessages.conversationId))
    .where(eq(aiMessages.id, messageId))
    .limit(1);
  const key = row?.imageKeys?.[index];
  if (!row || !key) throw new AppError("NOT_FOUND", "Ảnh mẫu không còn hoặc đã hết hạn lưu trữ.");
  if (row.userId !== user.id && user.role !== "admin") {
    throw new AppError("FORBIDDEN", "Bạn không có quyền xem ảnh này.");
  }
  return key;
}

export async function deleteGeneration(userId: string, id: string) {
  const [removed] = await db
    .delete(aiGenerations)
    .where(and(eq(aiGenerations.id, id), eq(aiGenerations.userId, userId)))
    .returning({ id: aiGenerations.id, storageKey: aiGenerations.storageKey });
  if (!removed) throw new AppError("NOT_FOUND", "Không tìm thấy ảnh này.");
  if (removed.storageKey) {
    await deleteStored(removed.storageKey).catch(() => undefined);
    await deleteStored(temporaryVariantKey(removed.id)).catch(() => undefined);
  }
  return { id: removed.id };
}

export async function getGenerationFileForUser(user: SessionUser, id: string) {
  const [row] = await db
    .select({
      id: aiGenerations.id,
      userId: aiGenerations.userId,
      storageKey: aiGenerations.storageKey,
      mime: aiGenerations.mime,
    })
    .from(aiGenerations)
    .where(eq(aiGenerations.id, id))
    .limit(1);

  if (!row || !row.storageKey) throw new AppError("NOT_FOUND", "Ảnh không tồn tại hoặc đã hết hạn lưu trữ.");
  if (row.userId !== user.id && user.role !== "admin") {
    throw new AppError("FORBIDDEN", "Bạn không có quyền xem ảnh này.");
  }

  return {
    id: row.id,
    storageKey: row.storageKey,
    mime: row.mime ?? "image/jpeg",
  };
}
