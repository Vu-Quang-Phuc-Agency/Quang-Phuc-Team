/** Runs once when the server starts (Next.js convention). Production only: a dev server must not send alerts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { startDailyTimer } = await import("@/lib/daily-timer");
  startDailyTimer();
}
