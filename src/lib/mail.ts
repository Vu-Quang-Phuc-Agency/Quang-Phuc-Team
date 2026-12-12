import "server-only";
import { createTransport } from "nodemailer";
import { AppError } from "@/lib/errors";
import { getMailSettings } from "@/lib/settings";

export type SendMailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendMail(input: SendMailInput) {
  const config = await getMailSettings();

  if (!config.enabled) {
    throw new AppError("VALIDATION_ERROR", "Gửi email đang tắt. Hãy bật trong phần cài đặt email.");
  }
  if (!config.host || !config.fromEmail) {
    throw new AppError("VALIDATION_ERROR", "Chưa cấu hình SMTP host hoặc email người gửi.");
  }

  const transport = createTransport({
    host: config.host,
    port: Number(config.port) || 587,
    secure: config.secure,
    auth: config.user ? { user: config.user, pass: config.password } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  try {
    await transport.sendMail({
      from: { name: config.fromName || undefined, address: config.fromEmail },
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
  } finally {
    transport.close();
  }
}
