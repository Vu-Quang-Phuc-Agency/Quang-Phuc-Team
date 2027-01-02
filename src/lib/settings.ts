import "server-only";
import { eq } from "drizzle-orm";
import { unstable_cache, updateTag } from "next/cache";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { APP_NAME } from "@/lib/copy";
import { normalizeTikTokTrendConfig, type TikTokTrendConfig } from "@/lib/tiktok-trend-config";

/** 🔒 Known settings keys. Add a key here before reading it anywhere. */
export const SETTING_KEYS = {
  contactUrl: "contact_url",
  instagramSessionId: "instagram_session_id",
  referralCode: "referral_code",
  facebookUrl: "facebook_url",
  zaloUrl: "zalo_url",
  zaloGroupUrl: "zalo_group_url",
  threadsUrl: "threads_url",
  thongtinForms: "thongtin_forms",
  seoSiteName: "seo_site_name",
  seoSiteUrl: "seo_site_url",
  seoTitle: "seo_title",
  seoDescription: "seo_description",
  seoKeywords: "seo_keywords",
  seoImage: "seo_image",
  seoGoogleVerification: "seo_google_verification",
  mailEnabled: "mail_enabled",
  mailHost: "mail_host",
  mailPort: "mail_port",
  mailSecure: "mail_secure",
  mailUser: "mail_user",
  mailPassword: "mail_password",
  mailFromName: "mail_from_name",
  mailFromEmail: "mail_from_email",
  mailNotifyEmail: "mail_notify_email",
  aiGroqApiKey: "ai_groq_api_key",
  aiGeminiApiKey: "ai_gemini_api_key",
  aiOpenrouterApiKey: "ai_openrouter_api_key",
  aiCfAccountId: "ai_cf_account_id",
  aiCfApiToken: "ai_cf_api_token",
  aiImageProvider: "ai_image_provider",
  aiDailyImageLimit: "ai_daily_image_limit",
  aiImageRetentionDays: "ai_image_retention_days",
  /** Written by the backup job, read on /admin/system. */
  backupStatus: "backup_status",
  /** Vietnam day ("YYYY-MM-DD") of the last daily job, and the alerts already sent. */
  systemDailyDay: "system_daily_day",
  systemAlertsSent: "system_alerts_sent",
  trendAutoCleanup: "trend_auto_cleanup",
  tiktokTrendConfig: "tiktok_trend_config",
  tiktokTrendLastSlot: "tiktok_trend_last_slot",
} as const;

const STRING_DEFAULTS = {
  [SETTING_KEYS.contactUrl]: "",
  [SETTING_KEYS.instagramSessionId]: "",
  [SETTING_KEYS.referralCode]: "YDFMM3RI",
  [SETTING_KEYS.facebookUrl]: "",
  [SETTING_KEYS.zaloUrl]: "",
  [SETTING_KEYS.zaloGroupUrl]: "",
  [SETTING_KEYS.threadsUrl]: "https://www.threads.com/@qphucs",
  [SETTING_KEYS.seoSiteName]: APP_NAME,
  [SETTING_KEYS.seoSiteUrl]: "",
  [SETTING_KEYS.seoTitle]: "Đăng ký nhà sáng tạo mẫu CapCut · Agency Quang Phúc",
  [SETTING_KEYS.seoDescription]:
    "Hướng dẫn từng bước đăng ký làm nhà sáng tạo mẫu CapCut cùng Agency Quang Phúc: tìm đại lý, điền form, mã giới thiệu và cách mở form khi chưa đủ điều kiện.",
  [SETTING_KEYS.seoKeywords]: "nhà sáng tạo mẫu CapCut, đăng ký mẫu CapCut, đại lý CapCut, Agency Quang Phúc",
  [SETTING_KEYS.seoImage]: "/brand/og-image-v2.png",
  [SETTING_KEYS.seoGoogleVerification]: "",
  [SETTING_KEYS.mailHost]: "",
  [SETTING_KEYS.mailPort]: "587",
  [SETTING_KEYS.mailUser]: "",
  [SETTING_KEYS.mailPassword]: "",
  [SETTING_KEYS.mailFromName]: APP_NAME,
  [SETTING_KEYS.mailFromEmail]: "",
  [SETTING_KEYS.mailNotifyEmail]: "",
  [SETTING_KEYS.aiGroqApiKey]: "",
  [SETTING_KEYS.aiGeminiApiKey]: "",
  [SETTING_KEYS.aiOpenrouterApiKey]: "",
  [SETTING_KEYS.aiCfAccountId]: "",
  [SETTING_KEYS.aiCfApiToken]: "",
  [SETTING_KEYS.aiImageProvider]: "cloudflare",
  [SETTING_KEYS.aiDailyImageLimit]: "5",
  [SETTING_KEYS.aiImageRetentionDays]: "14",
} as const;

const BOOLEAN_DEFAULTS = {
  [SETTING_KEYS.mailEnabled]: false,
  [SETTING_KEYS.mailSecure]: false,
  [SETTING_KEYS.trendAutoCleanup]: false,
} as const;

export const DEFAULT_TEAM_SETTINGS = {
  referralCode: STRING_DEFAULTS[SETTING_KEYS.referralCode],
  facebookUrl: STRING_DEFAULTS[SETTING_KEYS.facebookUrl],
  zaloUrl: STRING_DEFAULTS[SETTING_KEYS.zaloUrl],
  zaloGroupUrl: STRING_DEFAULTS[SETTING_KEYS.zaloGroupUrl],
  threadsUrl: STRING_DEFAULTS[SETTING_KEYS.threadsUrl],
} as const;

export const DEFAULT_SEO_SETTINGS = {
  siteName: STRING_DEFAULTS[SETTING_KEYS.seoSiteName],
  siteUrl: STRING_DEFAULTS[SETTING_KEYS.seoSiteUrl],
  title: STRING_DEFAULTS[SETTING_KEYS.seoTitle],
  description: STRING_DEFAULTS[SETTING_KEYS.seoDescription],
  keywords: STRING_DEFAULTS[SETTING_KEYS.seoKeywords],
  image: STRING_DEFAULTS[SETTING_KEYS.seoImage],
  googleVerification: STRING_DEFAULTS[SETTING_KEYS.seoGoogleVerification],
} as const;

export const DEFAULT_MAIL_SETTINGS = {
  enabled: BOOLEAN_DEFAULTS[SETTING_KEYS.mailEnabled],
  host: STRING_DEFAULTS[SETTING_KEYS.mailHost],
  port: STRING_DEFAULTS[SETTING_KEYS.mailPort],
  secure: BOOLEAN_DEFAULTS[SETTING_KEYS.mailSecure],
  user: STRING_DEFAULTS[SETTING_KEYS.mailUser],
  fromName: STRING_DEFAULTS[SETTING_KEYS.mailFromName],
  fromEmail: STRING_DEFAULTS[SETTING_KEYS.mailFromEmail],
  notifyEmail: STRING_DEFAULTS[SETTING_KEYS.mailNotifyEmail],
} as const;

type StringSettingKey = keyof typeof STRING_DEFAULTS;
type BooleanSettingKey = keyof typeof BOOLEAN_DEFAULTS;

const SETTINGS_CACHE_TAG = "settings";

async function readSettingValue(key: string): Promise<unknown> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return row?.value;
}

async function readStringValue(key: StringSettingKey): Promise<string> {
  const value = await readSettingValue(key);
  return typeof value === "string" ? value : STRING_DEFAULTS[key];
}

async function readBooleanValue(key: BooleanSettingKey): Promise<boolean> {
  const value = await readSettingValue(key);
  return typeof value === "boolean" ? value : BOOLEAN_DEFAULTS[key];
}

const readStringSetting = unstable_cache(readStringValue, ["string-setting"], {
  tags: [SETTINGS_CACHE_TAG],
  revalidate: 300,
});

const readSeoSettings = unstable_cache(
  async () => {
    const [siteName, siteUrl, title, description, keywords, image, googleVerification] = await Promise.all([
      readStringValue(SETTING_KEYS.seoSiteName),
      readStringValue(SETTING_KEYS.seoSiteUrl),
      readStringValue(SETTING_KEYS.seoTitle),
      readStringValue(SETTING_KEYS.seoDescription),
      readStringValue(SETTING_KEYS.seoKeywords),
      readStringValue(SETTING_KEYS.seoImage),
      readStringValue(SETTING_KEYS.seoGoogleVerification),
    ]);
    return { siteName, siteUrl, title, description, keywords, image, googleVerification };
  },
  ["seo-settings"],
  { tags: [SETTINGS_CACHE_TAG], revalidate: 300 },
);

const readMailSettings = unstable_cache(
  async () => {
    const [enabled, host, port, secure, user, password, fromName, fromEmail, notifyEmail] = await Promise.all([
      readBooleanValue(SETTING_KEYS.mailEnabled),
      readStringValue(SETTING_KEYS.mailHost),
      readStringValue(SETTING_KEYS.mailPort),
      readBooleanValue(SETTING_KEYS.mailSecure),
      readStringValue(SETTING_KEYS.mailUser),
      readStringValue(SETTING_KEYS.mailPassword),
      readStringValue(SETTING_KEYS.mailFromName),
      readStringValue(SETTING_KEYS.mailFromEmail),
      readStringValue(SETTING_KEYS.mailNotifyEmail),
    ]);
    return { enabled, host, port, secure, user, password, fromName, fromEmail, notifyEmail };
  },
  ["mail-settings"],
  { tags: [SETTINGS_CACHE_TAG], revalidate: 300 },
);

export async function getStringSetting(key: StringSettingKey): Promise<string> {
  return readStringSetting(key);
}

/** Uncached: decides whether data gets deleted, so a stale answer is not acceptable. */
export async function getTrendAutoCleanup(): Promise<boolean> {
  return readBooleanValue(SETTING_KEYS.trendAutoCleanup);
}

/** Uncached: scan config changes on /admin/trends should apply immediately on the next scan. */
export async function getTikTokTrendConfig(): Promise<TikTokTrendConfig> {
  return normalizeTikTokTrendConfig(await readSettingValue(SETTING_KEYS.tiktokTrendConfig));
}

export async function setTikTokTrendConfig(config: TikTokTrendConfig) {
  await db
    .insert(settings)
    .values({ key: SETTING_KEYS.tiktokTrendConfig, value: config })
    .onConflictDoUpdate({ target: settings.key, set: { value: config, updatedAt: new Date() } });
  updateTag(SETTINGS_CACHE_TAG);
}

export async function setStringSetting(key: StringSettingKey, value: string) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  updateTag(SETTINGS_CACHE_TAG);
}

export async function setBooleanSetting(key: BooleanSettingKey, value: boolean) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  updateTag(SETTINGS_CACHE_TAG);
}

export async function getContactUrl(): Promise<string> {
  return getStringSetting(SETTING_KEYS.contactUrl);
}

export async function getTeamSettings() {
  const [referralCode, facebookUrl, zaloUrl, zaloGroupUrl, threadsUrl] = await Promise.all([
    getStringSetting(SETTING_KEYS.referralCode),
    getStringSetting(SETTING_KEYS.facebookUrl),
    getStringSetting(SETTING_KEYS.zaloUrl),
    getStringSetting(SETTING_KEYS.zaloGroupUrl),
    getStringSetting(SETTING_KEYS.threadsUrl),
  ]);

  return { referralCode, facebookUrl, zaloUrl, zaloGroupUrl, threadsUrl };
}

export async function getSeoSettings() {
  return readSeoSettings();
}

export async function getMailSettings() {
  return readMailSettings();
}

export type AiImageProvider = "cloudflare" | "gemini";
export type AiRetentionDays = 7 | 14 | 30;

export type AiSettings = {
  groqApiKey: string;
  geminiApiKey: string;
  openrouterApiKey: string;
  cfAccountId: string;
  cfApiToken: string;
  imageProvider: AiImageProvider;
  dailyImageLimit: number;
  retentionDays: AiRetentionDays;
};

const readAiSettings = unstable_cache(
  async (): Promise<AiSettings> => {
    const [
      groqApiKey,
      geminiApiKey,
      openrouterApiKey,
      cfAccountId,
      cfApiToken,
      rawProvider,
      rawDailyLimit,
      rawRetention,
    ] = await Promise.all([
      readStringValue(SETTING_KEYS.aiGroqApiKey),
      readStringValue(SETTING_KEYS.aiGeminiApiKey),
      readStringValue(SETTING_KEYS.aiOpenrouterApiKey),
      readStringValue(SETTING_KEYS.aiCfAccountId),
      readStringValue(SETTING_KEYS.aiCfApiToken),
      readStringValue(SETTING_KEYS.aiImageProvider),
      readStringValue(SETTING_KEYS.aiDailyImageLimit),
      readStringValue(SETTING_KEYS.aiImageRetentionDays),
    ]);
    const imageProvider: AiImageProvider = rawProvider === "gemini" ? "gemini" : "cloudflare";
    const parsedLimit = Number(rawDailyLimit);
    const dailyImageLimit = Number.isInteger(parsedLimit) && parsedLimit >= 0 && parsedLimit <= 500 ? parsedLimit : 5;
    const parsedRetention = Number(rawRetention);
    const retentionDays: AiRetentionDays = parsedRetention === 7 || parsedRetention === 30 ? parsedRetention : 14;
    return {
      groqApiKey,
      geminiApiKey,
      openrouterApiKey,
      cfAccountId,
      cfApiToken,
      imageProvider,
      dailyImageLimit,
      retentionDays,
    };
  },
  ["ai-settings"],
  { tags: [SETTINGS_CACHE_TAG], revalidate: 300 },
);

export async function getAiSettings(): Promise<AiSettings> {
  return readAiSettings();
}

export async function getInstagramSessionId(): Promise<string> {
  return getStringSetting(SETTING_KEYS.instagramSessionId);
}

export async function getOwnerSettings() {
  const [contactUrl, team, seo, mail, instagramSessionId, ai] = await Promise.all([
    getStringSetting(SETTING_KEYS.contactUrl),
    getTeamSettings(),
    getSeoSettings(),
    getMailSettings(),
    getInstagramSessionId(),
    getAiSettings(),
  ]);

  return {
    contactUrl,
    ...team,
    seo,
    mail: {
      enabled: mail.enabled,
      host: mail.host,
      port: mail.port,
      secure: mail.secure,
      user: mail.user,
      fromName: mail.fromName,
      fromEmail: mail.fromEmail,
      notifyEmail: mail.notifyEmail,
      passwordSet: mail.password.length > 0,
    },
    instagram: {
      sessionSet: instagramSessionId.length > 0,
    },
    ai: {
      groqKeySet: ai.groqApiKey.length > 0,
      geminiKeySet: ai.geminiApiKey.length > 0,
      openrouterKeySet: ai.openrouterApiKey.length > 0,
      cfAccountId: ai.cfAccountId,
      cfTokenSet: ai.cfApiToken.length > 0,
      imageProvider: ai.imageProvider,
      dailyImageLimit: ai.dailyImageLimit,
      retentionDays: ai.retentionDays,
    },
  };
}
