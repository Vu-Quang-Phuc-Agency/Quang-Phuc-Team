"use server";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { action } from "@/lib/action";
import { checkChatProvider } from "@/lib/ai-chat";
import { checkCloudflareImage } from "@/lib/ai-image";
import { AppError } from "@/lib/errors";
import { extractInstagramSessionId } from "@/lib/instagram-link";
import { clearInstagramCache } from "@/lib/instagram-provider";
import { sendMail } from "@/lib/mail";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  getAiSettings,
  getInstagramSessionId,
  getMailSettings,
  getOwnerSettings,
  setBooleanSetting,
  setStringSetting,
  SETTING_KEYS,
} from "@/lib/settings";
import {
  aiCheckSchema,
  aiSettingsSchema,
  extractGoogleVerification,
  instagramSettingsSchema,
  mailSettingsSchema,
  normalizeHttpUrl,
  normalizeImageReference,
  seoSettingsSchema,
  testEmailSchema,
} from "./schemas";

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
    referralCode: z.string().trim().max(50),
    facebookUrl: z.string().trim().max(500),
    zaloUrl: z.string().trim().max(500),
    zaloGroupUrl: z.string().trim().max(500),
    threadsUrl: z.string().trim().max(500),
  }),
  permission: "system:settings",
  handler: async (input, { user }) => {
    const facebookUrl = normalizeWebUrl(input.facebookUrl);
    const zaloUrl = normalizeWebUrl(input.zaloUrl);
    const zaloGroupUrl = normalizeWebUrl(input.zaloGroupUrl);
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
    if (input.zaloGroupUrl.trim() && !zaloGroupUrl) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Link nhóm Zalo chưa hợp lệ. Hãy nhập URL bắt đầu bằng http:// hoặc https://.",
      );
    }
    if (input.threadsUrl.trim() && !threadsUrl) {
      throw new AppError("VALIDATION_ERROR", "Link Threads chưa hợp lệ. Hãy nhập URL hoặc @handle.");
    }

    const values = {
      referralCode: input.referralCode,
      facebookUrl,
      zaloUrl,
      zaloGroupUrl,
      threadsUrl,
    };

    await Promise.all([
      setStringSetting(SETTING_KEYS.referralCode, values.referralCode),
      setStringSetting(SETTING_KEYS.facebookUrl, values.facebookUrl),
      setStringSetting(SETTING_KEYS.zaloUrl, values.zaloUrl),
      setStringSetting(SETTING_KEYS.zaloGroupUrl, values.zaloGroupUrl),
      setStringSetting(SETTING_KEYS.threadsUrl, values.threadsUrl),
    ]);
    await writeAudit({
      actorId: user.id,
      action: "settings.team_info",
      targetType: "setting",
      targetId: "team_info",
      meta: values,
    });
    return values;
  },
});

export const setSeoSettingsAction = action({
  schema: seoSettingsSchema,
  permission: "system:settings",
  handler: async (input, { user }) => {
    const siteUrl = normalizeHttpUrl(input.siteUrl);
    if (input.siteUrl && !siteUrl) {
      throw new AppError("VALIDATION_ERROR", "URL website chưa hợp lệ.", {
        siteUrl: "Nhập URL bắt đầu bằng http:// hoặc https://.",
      });
    }

    const image = normalizeImageReference(input.image);
    if (input.image && !image) {
      throw new AppError("VALIDATION_ERROR", "Ảnh chia sẻ chưa hợp lệ.", {
        image: "Dùng đường dẫn nội bộ (/brand/...) hoặc URL http(s).",
      });
    }

    const values = {
      siteName: input.siteName,
      siteUrl,
      title: input.title,
      description: input.description,
      keywords: input.keywords,
      image,
      googleVerification: extractGoogleVerification(input.googleVerification),
    };

    await Promise.all([
      setStringSetting(SETTING_KEYS.seoSiteName, values.siteName),
      setStringSetting(SETTING_KEYS.seoSiteUrl, values.siteUrl),
      setStringSetting(SETTING_KEYS.seoTitle, values.title),
      setStringSetting(SETTING_KEYS.seoDescription, values.description),
      setStringSetting(SETTING_KEYS.seoKeywords, values.keywords),
      setStringSetting(SETTING_KEYS.seoImage, values.image),
      setStringSetting(SETTING_KEYS.seoGoogleVerification, values.googleVerification),
    ]);
    await writeAudit({
      actorId: user.id,
      action: "settings.seo",
      targetType: "setting",
      targetId: "seo",
      meta: values,
    });
    return values;
  },
});

export const setMailSettingsAction = action({
  schema: mailSettingsSchema,
  permission: "system:settings",
  handler: async (input, { user }) => {
    const current = await getMailSettings();
    const values = {
      enabled: input.enabled,
      host: input.host,
      port: input.port || "587",
      secure: input.secure,
      user: input.user,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      notifyEmail: input.notifyEmail,
    };
    const nextPassword = input.clearPassword ? "" : input.password ? input.password : undefined;
    const writes: Array<Promise<void>> = [
      setBooleanSetting(SETTING_KEYS.mailEnabled, values.enabled),
      setStringSetting(SETTING_KEYS.mailHost, values.host),
      setStringSetting(SETTING_KEYS.mailPort, values.port),
      setBooleanSetting(SETTING_KEYS.mailSecure, values.secure),
      setStringSetting(SETTING_KEYS.mailUser, values.user),
      setStringSetting(SETTING_KEYS.mailFromName, values.fromName),
      setStringSetting(SETTING_KEYS.mailFromEmail, values.fromEmail),
      setStringSetting(SETTING_KEYS.mailNotifyEmail, values.notifyEmail),
    ];
    if (nextPassword !== undefined) {
      writes.push(setStringSetting(SETTING_KEYS.mailPassword, nextPassword));
    }
    await Promise.all(writes);
    await writeAudit({
      actorId: user.id,
      action: "settings.mail",
      targetType: "setting",
      targetId: "mail",
      meta: {
        ...values,
        passwordChanged: nextPassword !== undefined && nextPassword.length > 0,
        passwordCleared: input.clearPassword === true,
      },
    });
    return {
      ...values,
      passwordSet: nextPassword !== undefined ? nextPassword.length > 0 : current.password.length > 0,
    };
  },
});

export const sendTestEmailAction = action({
  schema: testEmailSchema,
  permission: "system:settings",
  handler: async (input, { user }) => {
    const config = await getMailSettings();
    const to = input.to || config.notifyEmail || config.fromEmail;
    if (!to) {
      throw new AppError("VALIDATION_ERROR", "Nhập email nhận thử hoặc cấu hình email nhận thông báo.", {
        to: "Nhập email nhận thử.",
      });
    }

    const sentAt = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    try {
      await sendMail({
        to,
        subject: "Email thử từ Quang Phúc Team",
        text: `Đây là email thử từ Quang Phúc Team.\n\nThời gian gửi: ${sentAt}.\nNếu bạn nhận được email này, cấu hình SMTP đang hoạt động.`,
        html: `<p>Đây là email thử từ <strong>Quang Phúc Team</strong>.</p><p>Thời gian gửi: ${sentAt}.<br />Nếu bạn nhận được email này, cấu hình SMTP đang hoạt động.</p>`,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error("[mail] test send failed", error);
      throw new AppError(
        "UPSTREAM_ERROR",
        "Không gửi được email thử. Kiểm tra lại SMTP host, cổng, tài khoản và mật khẩu.",
      );
    }

    await writeAudit({
      actorId: user.id,
      action: "settings.mail_test",
      targetType: "setting",
      targetId: "mail",
      meta: { to },
    });
    return { to };
  },
});

export const setInstagramSettingsAction = action({
  schema: instagramSettingsSchema,
  permission: "system:settings",
  handler: async (input, { user }) => {
    const current = await getInstagramSessionId();
    let nextSession: string | undefined;

    if (input.clearSession) {
      nextSession = "";
    } else if (input.sessionId && input.sessionId.trim() !== "") {
      const extracted = extractInstagramSessionId(input.sessionId);
      if (!extracted) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Giá trị sessionid chưa hợp lệ. Hãy dán giá trị sessionid (hoặc chuỗi Cookie có chứa sessionid=...).",
          { sessionId: "Giá trị sessionid chưa hợp lệ." },
        );
      }
      nextSession = extracted;
    }

    if (nextSession !== undefined) {
      await setStringSetting(SETTING_KEYS.instagramSessionId, nextSession);
      clearInstagramCache();
      await writeAudit({
        actorId: user.id,
        action: "settings.instagram",
        targetType: "setting",
        targetId: SETTING_KEYS.instagramSessionId,
        meta: {
          sessionChanged: nextSession.length > 0,
          sessionCleared: input.clearSession === true,
        },
      });
    }

    return {
      sessionSet: nextSession !== undefined ? nextSession.length > 0 : current.length > 0,
    };
  },
});

export const setAiSettingsAction = action({
  schema: aiSettingsSchema,
  permission: "system:settings",
  handler: async (input, { user }) => {
    const current = await getAiSettings();
    const resolveSecret = (next: string | undefined, clear: boolean | undefined) => {
      if (clear) return "";
      if (next && next.trim() !== "") return next.trim();
      return undefined;
    };

    const nextGroq = resolveSecret(input.groqApiKey, input.clearGroqKey);
    const nextGemini = resolveSecret(input.geminiApiKey, input.clearGeminiKey);
    const nextOpenrouter = resolveSecret(input.openrouterApiKey, input.clearOpenrouterKey);
    const nextCfToken = resolveSecret(input.cfApiToken, input.clearCfToken);

    const writes: Array<Promise<void>> = [
      setStringSetting(SETTING_KEYS.aiCfAccountId, input.cfAccountId),
      setStringSetting(SETTING_KEYS.aiImageProvider, input.imageProvider),
      setStringSetting(SETTING_KEYS.aiDailyImageLimit, String(input.dailyImageLimit)),
      setStringSetting(SETTING_KEYS.aiImageRetentionDays, String(input.retentionDays)),
    ];
    if (nextGroq !== undefined) writes.push(setStringSetting(SETTING_KEYS.aiGroqApiKey, nextGroq));
    if (nextGemini !== undefined) writes.push(setStringSetting(SETTING_KEYS.aiGeminiApiKey, nextGemini));
    if (nextOpenrouter !== undefined) writes.push(setStringSetting(SETTING_KEYS.aiOpenrouterApiKey, nextOpenrouter));
    if (nextCfToken !== undefined) writes.push(setStringSetting(SETTING_KEYS.aiCfApiToken, nextCfToken));

    await Promise.all(writes);
    await writeAudit({
      actorId: user.id,
      action: "settings.ai",
      targetType: "setting",
      targetId: "ai",
      meta: {
        imageProvider: input.imageProvider,
        dailyImageLimit: input.dailyImageLimit,
        retentionDays: input.retentionDays,
        cfAccountIdSet: input.cfAccountId.length > 0,
        groqChanged: nextGroq !== undefined,
        geminiChanged: nextGemini !== undefined,
        openrouterChanged: nextOpenrouter !== undefined,
        cfTokenChanged: nextCfToken !== undefined,
      },
    });

    return {
      groqKeySet: nextGroq !== undefined ? nextGroq.length > 0 : current.groqApiKey.length > 0,
      geminiKeySet: nextGemini !== undefined ? nextGemini.length > 0 : current.geminiApiKey.length > 0,
      openrouterKeySet: nextOpenrouter !== undefined ? nextOpenrouter.length > 0 : current.openrouterApiKey.length > 0,
      cfAccountId: input.cfAccountId,
      cfTokenSet: nextCfToken !== undefined ? nextCfToken.length > 0 : current.cfApiToken.length > 0,
      imageProvider: input.imageProvider,
      dailyImageLimit: input.dailyImageLimit,
      retentionDays: input.retentionDays,
    };
  },
});

/** Calls one AI source for real with the saved key. The key itself never leaves the server. */
export const testAiProviderAction = action({
  schema: aiCheckSchema,
  permission: "system:settings",
  handler: async ({ target }, { user }) => {
    if (!consumeRateLimit(`ai-check:${user.id}`, 20, 10 * 60_000).allowed) {
      throw new AppError("RATE_LIMITED", "Bạn kiểm tra quá nhiều lần. Hãy đợi vài phút.");
    }
    const config = await getAiSettings();
    const result =
      target === "image"
        ? await checkCloudflareImage(config)
        : await checkChatProvider(target, {
            groqApiKey: config.groqApiKey,
            geminiApiKey: config.geminiApiKey,
            openrouterApiKey: config.openrouterApiKey,
          });
    return { target, ...result };
  },
});
