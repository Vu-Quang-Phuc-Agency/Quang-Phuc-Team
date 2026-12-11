"use server";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { action } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { getOwnerSettings, setStringSetting, SETTING_KEYS } from "@/lib/settings";

export const getOwnerSettingsAction = action({
  schema: z.object({}),
  permission: "system:settings",
  handler: () => getOwnerSettings(),
});

function normalizeContactUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|tel:|mailto:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeWebUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function normalizeThreadsUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("@")) return `https://www.threads.com/${trimmed}`;
  return normalizeWebUrl(trimmed);
}

export const setContactUrlAction = action({
  schema: z.object({ value: z.string().trim().max(500) }),
  permission: "system:settings",
  handler: async (input, { user }) => {
    const value = normalizeContactUrl(input.value);
    await setStringSetting(SETTING_KEYS.contactUrl, value);
    await writeAudit({
      actorId: user.id,
      action: "settings.contact_url",
      targetType: "setting",
      targetId: SETTING_KEYS.contactUrl,
      meta: { value },
    });
    return { value };
  },
});

export const setTeamInfoAction = action({
  schema: z.object({
    agcCode: z.string().trim().max(50),
    referralCode: z.string().trim().max(50),
    facebookUrl: z.string().trim().max(500),
    zaloUrl: z.string().trim().max(500),
    threadsUrl: z.string().trim().max(500),
  }),
  permission: "system:settings",
  handler: async (input, { user }) => {
    const facebookUrl = normalizeWebUrl(input.facebookUrl);
    const zaloUrl = normalizeWebUrl(input.zaloUrl);
    const threadsUrl = normalizeThreadsUrl(input.threadsUrl);

    if (input.facebookUrl.trim() && !facebookUrl) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Link Facebook chưa hợp lệ. Hãy nhập URL bắt đầu bằng http:// hoặc https://.",
      );
    }
    if (input.zaloUrl.trim() && !zaloUrl) {
      throw new AppError("VALIDATION_ERROR", "Link Zalo chưa hợp lệ. Hãy nhập URL bắt đầu bằng http:// hoặc https://.");
    }
    if (input.threadsUrl.trim() && !threadsUrl) {
      throw new AppError("VALIDATION_ERROR", "Link Threads chưa hợp lệ. Hãy nhập URL hoặc @handle.");
    }

    const values = {
      agcCode: input.agcCode,
      referralCode: input.referralCode,
      facebookUrl,
      zaloUrl,
      threadsUrl,
    };

    await Promise.all([
      setStringSetting(SETTING_KEYS.agcCode, values.agcCode),
      setStringSetting(SETTING_KEYS.referralCode, values.referralCode),
      setStringSetting(SETTING_KEYS.facebookUrl, values.facebookUrl),
      setStringSetting(SETTING_KEYS.zaloUrl, values.zaloUrl),
      setStringSetting(SETTING_KEYS.threadsUrl, values.threadsUrl),
    ]);
    await writeAudit({
      actorId: user.id,
      action: "settings.team_info",
      targetType: "setting",
      targetId: "team_agc",
      meta: values,
    });
    return values;
  },
});
