import { rm } from "node:fs/promises";
import path from "node:path";
import { eq, inArray, like } from "drizzle-orm";
import { db } from "@/db";
import { feedbackSubmissions, fileBlobs, files, settings, trendItems } from "@/db/schema";
import { SETTING_KEYS } from "@/lib/settings";
import { DEFAULT_FORM_SETTINGS, normalizeThongtinSettings } from "@/lib/thongtin-config";
import { E2E_FEEDBACK_PREFIX, E2E_TREND_COUNT, E2E_TREND_PREFIX } from "./credentials";
import { isLocalDatabase } from "./db-guard";

/** Removes feedback rows created by the E2E suite and their uploaded attachments. */
export async function removeE2eFeedback() {
  const filter = like(feedbackSubmissions.title, `${E2E_FEEDBACK_PREFIX}%`);
  const rows = await db
    .select({ attachmentId: feedbackSubmissions.attachmentId })
    .from(feedbackSubmissions)
    .where(filter);
  const attachmentIds = rows
    .map((row) => row.attachmentId)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  if (attachmentIds.length > 0) {
    const removed = await db
      .delete(files)
      .where(inArray(files.id, attachmentIds))
      .returning({ storageKey: files.storageKey });
    const dbKeys = removed.filter((file) => file.storageKey.startsWith("db/")).map((file) => file.storageKey);
    if (dbKeys.length > 0) await db.delete(fileBlobs).where(inArray(fileBlobs.key, dbKeys));
    for (const file of removed) {
      await rm(path.join(process.cwd(), "storage", file.storageKey), { force: true });
    }
  }

  await db.delete(feedbackSubmissions).where(filter);
}

export async function removeE2eTrends() {
  await db.delete(trendItems).where(like(trendItems.title, `${E2E_TREND_PREFIX}%`));
}

/** Published trends show to every member, so they are only ever added to a database on this machine. */
export async function addE2eTrends() {
  await removeE2eTrends();
  if (!isLocalDatabase()) return;
  const now = Date.now();
  const playable = Array.from({ length: E2E_TREND_COUNT }, (_, i) => {
    const url = `https://www.tiktok.com/@e2e/video/700000000000000000${i + 1}`;
    return {
      type: "capcut_edit" as const,
      source: "manual",
      url,
      title: `${E2E_TREND_PREFIX} ${i + 1}`,
      videoUrl: url,
      // The tests answer the video request themselves; no file is needed.
      videoKey: `trend/e2e-${i + 1}.mp4`,
      status: "published" as const,
      publishedAt: new Date(now - i * 60_000),
    };
  });
  const template = "https://www.capcut.com/template-detail/7000000000000000099";
  await db.insert(trendItems).values([
    ...playable,
    {
      type: "capcut_edit",
      source: "capcut-app",
      url: template,
      title: `${E2E_TREND_PREFIX} gốc`,
      videoUrl: template,
      videoAttempts: 3,
      status: "published",
      publishedAt: new Date(now),
    },
  ]);
}

/** Keeps the public form deterministic while preserving the admin's custom copy. */
export async function prepareThongtinFormSettings() {
  const [row] = await db.select().from(settings).where(eq(settings.key, SETTING_KEYS.thongtinForms)).limit(1);
  const current = row ? normalizeThongtinSettings(row.value) : DEFAULT_FORM_SETTINGS;
  const value = { ...current, mode: "registration" as const, registrationEnabled: true, feedbackEnabled: true };
  await db
    .insert(settings)
    .values({ key: SETTING_KEYS.thongtinForms, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}
