import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { SETTING_KEYS } from "@/lib/settings";
import { DEFAULT_FORM_SETTINGS, normalizeThongtinSettings, type ThongtinFormSettings } from "@/lib/thongtin-config";

/** Reads the admin-managed /thongtin configuration, falling back to safe defaults. */
export async function getThongtinFormSettings(): Promise<ThongtinFormSettings> {
  const [row] = await db.select().from(settings).where(eq(settings.key, SETTING_KEYS.thongtinForms)).limit(1);
  return row ? normalizeThongtinSettings(row.value) : DEFAULT_FORM_SETTINGS;
}

export async function setThongtinFormSettings(value: ThongtinFormSettings): Promise<void> {
  const normalized = normalizeThongtinSettings(value);
  await db
    .insert(settings)
    .values({ key: SETTING_KEYS.thongtinForms, value: normalized })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: normalized, updatedAt: new Date() },
    });
}
