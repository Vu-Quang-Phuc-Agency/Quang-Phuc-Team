import { sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { runScan } from "@/features/trends/service";
import { queueTrendVideos } from "@/features/trends/video";
import { isDailyRequest, trendSlotKeyInVietnam } from "@/lib/daily-timer";
import { getTikTokTrendConfig, SETTING_KEYS } from "@/lib/settings";

export const dynamic = "force-dynamic";

async function claimTrendSlot(slot: string, now: Date): Promise<boolean> {
  const claimed = await db
    .insert(settings)
    .values({ key: SETTING_KEYS.tiktokTrendLastSlot, value: slot })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: slot, updatedAt: now },
      setWhere: sql`${settings.value} <> ${JSON.stringify(slot)}::jsonb`,
    })
    .returning({ key: settings.key });
  return claimed.length > 0;
}

/** Twice-daily TikTok trend scan (08:00 & 20:00 VN), callable only by this web process (docs/04-architecture.md §3.10). */
export async function POST(request: Request) {
  if (!isDailyRequest(request)) return new Response("Not found", { status: 404 });

  const config = await getTikTokTrendConfig();
  if (!config.autoScanEnabled) return Response.json({ ok: true, skipped: "disabled" });

  const now = new Date();
  const slot = trendSlotKeyInVietnam(now.getTime());
  if (!slot) return Response.json({ ok: true, skipped: "before_first_slot" });
  if (!(await claimTrendSlot(slot, now))) return Response.json({ ok: true, skipped: "already_ran", slot });

  try {
    const results = await runScan(now);
    const created = results.reduce((sum, item) => sum + item.created, 0);
    if (created > 0) after(queueTrendVideos);
    return Response.json({ ok: true, slot, sources: results.length, created });
  } catch (error) {
    console.error("[trends-cron] scan failed", error);
    return Response.json({ ok: false, slot, error: "scan_failed" }, { status: 500 });
  }
}
