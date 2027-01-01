import { claimDailyRun, sendSystemAlerts } from "@/features/system/daily";
import { purgeOldTrends } from "@/features/trends/cleanup";
import { isDailyRequest } from "@/lib/daily-timer";
import { getTrendAutoCleanup } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** One failing job must not stop the others. */
async function attempt<T>(name: string, job: () => Promise<T>): Promise<T | "failed"> {
  try {
    return await job();
  } catch (error) {
    console.error(`[daily] ${name} failed`, error);
    return "failed";
  }
}

/** The once-a-day job, called only by this same process (docs/04-architecture.md §3.10). */
export async function POST(request: Request) {
  if (!isDailyRequest(request)) return new Response("Not found", { status: 404 });
  if (!(await claimDailyRun())) return Response.json({ ok: true, skipped: true });

  const trends = (await getTrendAutoCleanup()) ? await attempt("trends", () => purgeOldTrends(null)) : "off";
  const alerts = await attempt("alerts", () => sendSystemAlerts());
  return Response.json({ ok: trends !== "failed" && alerts !== "failed", trends, alerts });
}
