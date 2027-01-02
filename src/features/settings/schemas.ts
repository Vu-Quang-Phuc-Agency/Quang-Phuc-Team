import { z } from "zod";

const emailField = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === "" || z.email().safeParse(value).success, "Email không hợp lệ.");

export const seoSettingsSchema = z.object({
  siteName: z.string().trim().min(1, "Nhập tên website.").max(80),
  siteUrl: z.string().trim().max(500),
  title: z.string().trim().min(1, "Nhập tiêu đề SEO.").max(120),
  description: z.string().trim().min(1, "Nhập mô tả SEO.").max(320),
  keywords: z.string().trim().max(300),
  image: z.string().trim().max(500),
  googleVerification: z.string().trim().max(300),
});

export type SeoSettingsValues = z.output<typeof seoSettingsSchema>;

export const mailSettingsSchema = z
  .object({
    enabled: z.boolean(),
    host: z.string().trim().max(255),
    port: z.string().trim().max(5),
    secure: z.boolean(),
    user: z.string().trim().max(255),
    password: z.string().max(500).optional(),
    clearPassword: z.boolean().optional(),
    fromName: z.string().trim().max(100),
    fromEmail: emailField,
    notifyEmail: emailField,
  })
  .superRefine((value, ctx) => {
    if (value.port) {
      const port = Number(value.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        ctx.addIssue({ code: "custom", path: ["port"], message: "Cổng SMTP phải từ 1 đến 65535." });
      }
    }
    if (!value.enabled) return;
    if (!value.host) {
      ctx.addIssue({ code: "custom", path: ["host"], message: "Nhập SMTP host." });
    }
    if (!value.port) {
      ctx.addIssue({ code: "custom", path: ["port"], message: "Nhập cổng SMTP." });
    }
    if (!value.fromEmail) {
      ctx.addIssue({ code: "custom", path: ["fromEmail"], message: "Nhập email người gửi." });
    }
  });

export type MailSettingsValues = z.output<typeof mailSettingsSchema>;

export const testEmailSchema = z.object({
  to: emailField,
});

export const instagramSettingsSchema = z.object({
  sessionId: z.string().max(2000).optional(),
  clearSession: z.boolean().optional(),
});

const optionalSecretKey = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !/[\r\n\u0000-\u001f]/.test(v), "API key không hợp lệ.")
  .optional();

/** Why a value cannot be a Cloudflare Account ID (32 hex characters), or null when it can. Empty is allowed. */
export function cloudflareAccountIdProblem(value: string): string | null {
  const v = value.trim();
  if (v === "" || /^[0-9a-f]{32}$/i.test(v)) return null;
  if (/^cf[a-z]*_/i.test(v) || v.length > 40) {
    return "Dãy này là API Token, không phải Account ID. Hãy dán nó vào ô Cloudflare API Token.";
  }
  return "Account ID có đúng 32 ký tự gồm số và chữ a–f. Hãy chép lại dòng Account ID (không phải Zone ID).";
}

export const AI_CHECK_TARGETS = ["groq", "gemini", "openrouter", "image"] as const;
export const aiCheckSchema = z.object({ target: z.enum(AI_CHECK_TARGETS) });

export const aiSettingsSchema = z.object({
  groqApiKey: optionalSecretKey,
  clearGroqKey: z.boolean().optional(),
  geminiApiKey: optionalSecretKey,
  clearGeminiKey: z.boolean().optional(),
  openrouterApiKey: optionalSecretKey,
  clearOpenrouterKey: z.boolean().optional(),
  cfAccountId: z
    .string()
    .trim()
    .max(128)
    .superRefine((value, ctx) => {
      const problem = cloudflareAccountIdProblem(value);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    })
    .transform((value) => value.toLowerCase()),
  cfApiToken: optionalSecretKey,
  clearCfToken: z.boolean().optional(),
  imageProvider: z.enum(["cloudflare", "gemini"]),
  dailyImageLimit: z.coerce.number().int().min(0, "Hạn mức phải từ 0 trở lên.").max(500, "Tối đa 500 lượt/ngày."),
  retentionDays: z.union([z.literal(7), z.literal(14), z.literal(30)]),
});

export function normalizeHttpUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("//")) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function normalizeImageReference(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  return normalizeHttpUrl(trimmed);
}

export function extractGoogleVerification(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  return match ? match[1] : trimmed;
}
