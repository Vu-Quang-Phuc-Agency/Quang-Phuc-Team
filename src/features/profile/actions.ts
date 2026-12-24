"use server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { files, tiktokChannels, users } from "@/db/schema";
import { action } from "@/lib/action";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/errors";
import { emit } from "@/lib/realtime";
import {
  addChannelSchema,
  completeProfileSchema,
  removeChannelSchema,
  setAvatarSchema,
  syncChannelSchema,
  updateOwnProfileSchema,
} from "./schemas";
import { channelProfileValues, fetchTikTokProfile } from "@/lib/tiktok-profile";
import { parseTikTokHandle } from "@/lib/tiktok-link";

const channelColumns = {
  id: tiktokChannels.id,
  username: tiktokChannels.username,
  url: tiktokChannels.url,
  displayName: tiktokChannels.displayName,
  avatarUrl: tiktokChannels.avatarUrl,
  bio: tiktokChannels.bio,
  isVerified: tiktokChannels.isVerified,
  followerCount: tiktokChannels.followerCount,
  followingCount: tiktokChannels.followingCount,
  likeCount: tiktokChannels.likeCount,
  videoCount: tiktokChannels.videoCount,
  profileSyncedAt: tiktokChannels.profileSyncedAt,
};

/** Any signed-in member edits their own profile. */
export const updateOwnProfile = action({
  schema: updateOwnProfileSchema,
  handler: async (input, { user }) => {
    await db
      .update(users)
      .set({
        name: input.name,
        phone: input.phone?.trim() ? input.phone.trim() : null,
        contactEmail: input.contactEmail?.trim() ? input.contactEmail.trim() : null,
        facebookUrl: input.facebookUrl?.trim() ? input.facebookUrl.trim() : null,
        capcutId: input.capcutId?.trim() ? input.capcutId.trim() : null,
        // Omitted fields stay untouched; an empty value clears them.
        birthDate: input.birthDate === undefined ? undefined : input.birthDate || null,
        region: input.region === undefined ? undefined : input.region || null,
      })
      .where(eq(users.id, user.id));
    await emit("member.updated", { id: user.id });
    return { id: user.id };
  },
});

/** First-login onboarding: saves the required profile fields and unlocks the app. */
export const completeProfile = action({
  schema: completeProfileSchema,
  permission: "profile:edit_own",
  allowBeforeOnboarding: true,
  handler: async (input, { user }) => {
    const avatarFileId = input.avatarFileId?.trim() ?? "";
    let image: string | null = null;
    if (avatarFileId) {
      const [file] = await db.select({ kind: files.kind }).from(files).where(eq(files.id, avatarFileId)).limit(1);
      if (!file || file.kind !== "image") {
        throw new AppError("VALIDATION_ERROR", "Ảnh đại diện không hợp lệ.", {
          avatarFileId: "Ảnh đại diện không hợp lệ.",
        });
      }
      image = `/api/files/${avatarFileId}`;
    }

    // TikTok is optional here; more channels can be added later on the profile page.
    const handle = input.tiktok ? parseTikTokHandle(input.tiktok) : null;
    if (input.tiktok && !handle) {
      throw new AppError("VALIDATION_ERROR", "Link TikTok không hợp lệ.", {
        tiktok: "Link TikTok không hợp lệ.",
      });
    }

    const [existing] = handle
      ? await db
          .select({ id: tiktokChannels.id })
          .from(tiktokChannels)
          .where(and(eq(tiktokChannels.userId, user.id), eq(tiktokChannels.username, handle)))
          .limit(1)
      : [];
    const profile = handle && !existing ? await fetchTikTokProfile(handle).catch(() => null) : null;

    // A UID already set by an admin wins over whatever the browser sends.
    const capcutUid = user.capcutUid || input.capcutUid;

    const save = db.transaction(async (tx) => {
      if (handle && !existing) {
        await tx
          .insert(tiktokChannels)
          .values({
            userId: user.id,
            username: handle,
            url: `https://www.tiktok.com/@${handle}`,
            ...(profile ? channelProfileValues(profile) : {}),
          })
          .onConflictDoNothing();
      }
      await tx
        .update(users)
        .set({
          name: input.name,
          phone: input.phone.trim(),
          contactEmail: input.contactEmail?.trim() ? input.contactEmail.trim() : null,
          facebookUrl: input.facebookUrl?.trim() ? input.facebookUrl.trim() : null,
          capcutId: input.capcutId.trim(),
          capcutUid,
          birthDate: input.birthDate,
          region: input.region,
          ...(image ? { image } : {}),
          mustCompleteProfile: false,
        })
        .where(eq(users.id, user.id));
    });
    try {
      await save;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const message = "CapCut UID này đã được dùng. Hãy kiểm tra lại hoặc liên hệ ban quản trị.";
      throw new AppError("CONFLICT", message, { capcutUid: message });
    }

    await emit("member.updated", { id: user.id });
    return { id: user.id, image };
  },
});

export const setMyAvatar = action({
  schema: setAvatarSchema,
  handler: async (input, { user }) => {
    const [file] = await db.select({ kind: files.kind }).from(files).where(eq(files.id, input.fileId)).limit(1);
    if (!file || file.kind !== "image") throw new AppError("VALIDATION_ERROR", "Hãy chọn một ảnh.");
    await db
      .update(users)
      .set({ image: `/api/files/${input.fileId}` })
      .where(eq(users.id, user.id));
    await emit("member.updated", { id: user.id });
    return { image: `/api/files/${input.fileId}` };
  },
});

export const listMyChannels = action({
  schema: z.object({}),
  handler: async (_input, { user }) =>
    db
      .select(channelColumns)
      .from(tiktokChannels)
      .where(eq(tiktokChannels.userId, user.id))
      .orderBy(asc(tiktokChannels.createdAt)),
});

export const addMyChannel = action({
  schema: addChannelSchema,
  handler: async (input, { user }) => {
    const handle = input.username.replace(/^@/, "");
    const [existing] = await db
      .select({ id: tiktokChannels.id })
      .from(tiktokChannels)
      .where(and(eq(tiktokChannels.userId, user.id), eq(tiktokChannels.username, handle)))
      .limit(1);
    if (existing) throw new AppError("CONFLICT", "Kênh này đã có trong danh sách của bạn.");

    const profile = await fetchTikTokProfile(handle).catch(() => null);
    const [row] = await db
      .insert(tiktokChannels)
      .values({
        userId: user.id,
        username: handle,
        url: `https://www.tiktok.com/@${handle}`,
        ...(profile ? channelProfileValues(profile) : {}),
      })
      .returning(channelColumns);
    await emit("member.updated", { id: user.id });
    return { ...row, profileSynced: profile !== null };
  },
});

export const syncMyChannel = action({
  schema: syncChannelSchema,
  handler: async (input, { user }) => {
    const [channel] = await db
      .select({ id: tiktokChannels.id, username: tiktokChannels.username })
      .from(tiktokChannels)
      .where(and(eq(tiktokChannels.id, input.id), eq(tiktokChannels.userId, user.id)))
      .limit(1);
    if (!channel) throw new AppError("NOT_FOUND");

    const profile = await fetchTikTokProfile(channel.username).catch(() => null);
    if (!profile) throw new AppError("UPSTREAM_ERROR", "Không lấy được thông tin kênh TikTok. Hãy thử lại.");

    const [row] = await db
      .update(tiktokChannels)
      .set(channelProfileValues(profile))
      .where(eq(tiktokChannels.id, channel.id))
      .returning(channelColumns);
    await emit("member.updated", { id: user.id });
    return row;
  },
});

export const removeMyChannel = action({
  schema: removeChannelSchema,
  handler: async (input, { user }) => {
    await db.delete(tiktokChannels).where(and(eq(tiktokChannels.id, input.id), eq(tiktokChannels.userId, user.id)));
    return { id: input.id };
  },
});
