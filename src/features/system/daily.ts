import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { dayKeyInVietnam } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { notifyAdmins } from "@/lib/notify";
import { getMailSettings, SETTING_KEYS } from "@/lib/settings";
import { collectAlerts } from "./alerts";
import { backupState } from "./levels";
import { getSystemOverview } from "./service";

const MAX_REMEMBERED = 200;
const sentSchema = z.array(z.string());

/** True for the first caller of the day only, also when the web restarted in between. */
export async function claimDailyRun(now = new Date()): Promise<boolean> {
  const day = dayKeyInVietnam(now);
  const claimed = await db
    .insert(settings)
    .values({ key: SETTING_KEYS.systemDailyDay, value: day })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: day, updatedAt: now },
      setWhere: sql`${settings.value} <> ${JSON.stringify(day)}::jsonb`,
    })
    .returning({ key: settings.key });
  return claimed.length > 0;
}

async function readSent(): Promise<string[]> {
  const [row] = await db.select().from(settings).where(eq(settings.key, SETTING_KEYS.systemAlertsSent)).limit(1);
  const parsed = sentSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : [];
}

/** Tells admins about everything new since the last check: bell always, email when it is set up. */
export async function sendSystemAlerts(now = new Date()): Promise<{ sent: number; emailed: boolean }> {
  const [overview, sent] = await Promise.all([getSystemOverview(), readSent()]);
  const alerts = collectAlerts(
    {
      services: overview.services,
      // Memory goes up and down by the minute, so one reading a day says nothing.
      capacity: overview.capacity.filter((item) => item.label !== "RAM VPS"),
      backup: backupState(overview.backup, now.getTime()),
    },
    dayKeyInVietnam(now),
  ).filter((alert) => !sent.includes(alert.key));
  if (alerts.length === 0) return { sent: 0, emailed: false };

  const title = alerts.length === 1 ? "Hệ thống cần chú ý" : `Hệ thống có ${alerts.length} việc cần chú ý`;
  const body = alerts.map((alert) => alert.text).join(" ");
  await notifyAdmins({ type: "system.alert", title, body, link: "/admin/system" });

  const value = [...sent, ...alerts.map((alert) => alert.key)].slice(-MAX_REMEMBERED);
  await db
    .insert(settings)
    .values({ key: SETTING_KEYS.systemAlertsSent, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } });

  const mail = await getMailSettings();
  const to = mail.notifyEmail || mail.fromEmail;
  if (!mail.enabled || !to) return { sent: alerts.length, emailed: false };
  try {
    const list = alerts.map((alert) => `- ${alert.text}`).join("\n");
    await sendMail({ to, subject: title, text: `${list}\n\nMở trang Hệ thống & dữ liệu trong khu quản trị để xử lý.` });
    return { sent: alerts.length, emailed: true };
  } catch (error) {
    // The bell already has it; a wrong mail setting must not stop the rest of the daily job.
    console.error("[system] alert email failed:", error instanceof Error ? error.message : "unknown error");
    return { sent: alerts.length, emailed: false };
  }
}
