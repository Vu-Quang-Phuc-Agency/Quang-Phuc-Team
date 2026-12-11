import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

/** 🔒 Known settings keys. Add a key here before reading it anywhere. */
export const SETTING_KEYS = {
  contactUrl: "contact_url",
  pinterestBoardUrl: "pinterest_board_url",
  agcCode: "agc_code",
  referralCode: "referral_code",
  facebookUrl: "facebook_url",
  zaloUrl: "zalo_url",
  threadsUrl: "threads_url",
  thongtinForms: "thongtin_forms",
} as const;

const STRING_DEFAULTS = {
  [SETTING_KEYS.contactUrl]: "",
  [SETTING_KEYS.pinterestBoardUrl]: "",
  [SETTING_KEYS.agcCode]: "CCNV0165",
  [SETTING_KEYS.referralCode]: "YDFMM3RI",
  [SETTING_KEYS.facebookUrl]: "",
  [SETTING_KEYS.zaloUrl]: "",
  [SETTING_KEYS.threadsUrl]: "https://www.threads.com/@qphucs",
} as const;

export const DEFAULT_TEAM_SETTINGS = {
  agcCode: STRING_DEFAULTS[SETTING_KEYS.agcCode],
  referralCode: STRING_DEFAULTS[SETTING_KEYS.referralCode],
  facebookUrl: STRING_DEFAULTS[SETTING_KEYS.facebookUrl],
  zaloUrl: STRING_DEFAULTS[SETTING_KEYS.zaloUrl],
  threadsUrl: STRING_DEFAULTS[SETTING_KEYS.threadsUrl],
} as const;

type StringSettingKey = keyof typeof STRING_DEFAULTS;

export async function getStringSetting(key: StringSettingKey): Promise<string> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return typeof row?.value === "string" ? row.value : STRING_DEFAULTS[key];
}

export async function setStringSetting(key: StringSettingKey, value: string) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

export async function getContactUrl(): Promise<string> {
  return getStringSetting(SETTING_KEYS.contactUrl);
}

export async function getTeamSettings() {
  const [agcCode, referralCode, facebookUrl, zaloUrl, threadsUrl] = await Promise.all([
    getStringSetting(SETTING_KEYS.agcCode),
    getStringSetting(SETTING_KEYS.referralCode),
    getStringSetting(SETTING_KEYS.facebookUrl),
    getStringSetting(SETTING_KEYS.zaloUrl),
    getStringSetting(SETTING_KEYS.threadsUrl),
  ]);

  return { agcCode, referralCode, facebookUrl, zaloUrl, threadsUrl };
}

export async function getOwnerSettings() {
  const [contactUrl, pinterestBoardUrl, team] = await Promise.all([
    getStringSetting(SETTING_KEYS.contactUrl),
    getStringSetting(SETTING_KEYS.pinterestBoardUrl),
    getTeamSettings(),
  ]);

  return { contactUrl, pinterestBoardUrl, ...team };
}
