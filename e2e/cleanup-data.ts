import { rm } from "node:fs/promises";
import path from "node:path";
import { eq, inArray, like } from "drizzle-orm";
import { db } from "@/db";
import { feedbackSubmissions, fileBlobs, files, settings } from "@/db/schema";
import { SETTING_KEYS } from "@/lib/settings";
import { DEFAULT_FORM_SETTINGS, normalizeThongtinSettings } from "@/lib/thongtin-config";
import { E2E_FEEDBACK_PREFIX } from "./credentials";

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
