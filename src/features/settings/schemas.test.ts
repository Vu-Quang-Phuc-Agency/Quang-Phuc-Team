import { describe, expect, it } from "vitest";
import {
  aiSettingsSchema,
  cloudflareAccountIdProblem,
  extractGoogleVerification,
  mailSettingsSchema,
  normalizeHttpUrl,
  normalizeImageReference,
  seoSettingsSchema,
  testEmailSchema,
} from "./schemas";

const seo = {
  siteName: "Quang Phúc Team",
  siteUrl: "vuquangphuc.com",
  title: "CapCut cho video ngắn",
  description: "Hướng dẫn đăng ký nhà sáng tạo mẫu CapCut.",
  keywords: "CapCut, Quang Phúc",
  image: "/brand/lockup-white-v2.png",
  googleVerification: "",
};

const mail = {
  enabled: false,
  host: "",
  port: "587",
  secure: false,
  user: "",
  password: "",
  clearPassword: false,
  fromName: "Quang Phúc Team",
  fromEmail: "",
  notifyEmail: "",
};

describe("seoSettingsSchema", () => {
  it("accepts valid SEO settings and trims text", () => {
    const result = seoSettingsSchema.parse({ ...seo, siteName: "  Quang Phúc Team  " });
    expect(result.siteName).toBe("Quang Phúc Team");
  });

  it("requires a site name and title", () => {
    expect(seoSettingsSchema.safeParse({ ...seo, siteName: "" }).success).toBe(false);
    expect(seoSettingsSchema.safeParse({ ...seo, title: "" }).success).toBe(false);
  });
});

describe("mailSettingsSchema", () => {
  it("allows disabled mail with empty SMTP fields", () => {
    expect(mailSettingsSchema.safeParse(mail).success).toBe(true);
  });

  it("requires host and sender when mail is enabled", () => {
    const enabled = { ...mail, enabled: true };
    const result = mailSettingsSchema.safeParse(enabled);
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("host");
      expect(paths).toContain("fromEmail");
    }
  });

  it("accepts a complete enabled configuration", () => {
    expect(
      mailSettingsSchema.safeParse({ ...mail, enabled: true, host: "smtp.gmail.com", fromEmail: "team@example.com" })
        .success,
    ).toBe(true);
  });

  it("rejects an out-of-range port", () => {
    expect(mailSettingsSchema.safeParse({ ...mail, port: "70000" }).success).toBe(false);
  });

  it("rejects invalid sender and notification emails", () => {
    expect(mailSettingsSchema.safeParse({ ...mail, fromEmail: "khong-hop-le" }).success).toBe(false);
    expect(mailSettingsSchema.safeParse({ ...mail, notifyEmail: "khong-hop-le" }).success).toBe(false);
  });
});

describe("testEmailSchema", () => {
  it("allows an empty recipient to use the notification email", () => {
    expect(testEmailSchema.safeParse({ to: "" }).success).toBe(true);
  });

  it("rejects an invalid recipient", () => {
    expect(testEmailSchema.safeParse({ to: "sai-email" }).success).toBe(false);
  });
});

describe("settings normalizers", () => {
  it("adds https to bare URLs and rejects invalid URLs", () => {
    expect(normalizeHttpUrl("vuquangphuc.com")).toBe("https://vuquangphuc.com/");
    expect(normalizeHttpUrl("khong phai url")).toBe("");
  });

  it("keeps internal image paths and rejects protocol-relative paths", () => {
    expect(normalizeImageReference("/brand/lockup-white-v2.png")).toBe("/brand/lockup-white-v2.png");
    expect(normalizeImageReference("//evil.example/og.png")).toBe("");
    expect(normalizeImageReference("https://cdn.example/og.png")).toBe("https://cdn.example/og.png");
  });

  it("extracts the token from a pasted Google verification meta tag", () => {
    expect(extractGoogleVerification('<meta name="google-site-verification" content="abc123" />')).toBe("abc123");
    expect(extractGoogleVerification("abc123")).toBe("abc123");
  });
});

describe("Cloudflare Account ID", () => {
  const base = { imageProvider: "cloudflare", dailyImageLimit: 5, retentionDays: 14 };
  it("accepts 32 hex characters and stores them in lower case", () => {
    const parsed = aiSettingsSchema.parse({ ...base, cfAccountId: " 0123456789ABCDEF0123456789abcdef " });
    expect(parsed.cfAccountId).toBe("0123456789abcdef0123456789abcdef");
    expect(cloudflareAccountIdProblem("")).toBeNull();
  });
  it("spots a token pasted into the Account ID box", () => {
    expect(cloudflareAccountIdProblem(`cfut_${"a".repeat(48)}`)).toContain("API Token");
    expect(aiSettingsSchema.safeParse({ ...base, cfAccountId: `cfut_${"a".repeat(48)}` }).success).toBe(false);
  });
  it("refuses anything else that is not an Account ID", () => {
    expect(cloudflareAccountIdProblem("acc123456")).toContain("32 ký tự");
  });
});
