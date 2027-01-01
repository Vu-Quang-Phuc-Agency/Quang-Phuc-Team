import { sql } from "drizzle-orm";
import { db } from "@/db";
import { storageIsWritable } from "@/lib/storage";

export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 3000;
/**
 * Neon Free bills the time the database is awake, and every query wakes it for five minutes. A good answer is
 * remembered for an hour so an uptime monitor cannot keep it awake all month; a bad one is checked again each time.
 */
const HEALTHY_TTL_MS = 60 * 60_000;
let healthyUntil = 0;

async function databaseIsHealthy(): Promise<boolean> {
  if (healthyUntil > Date.now()) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database health check timed out")), DB_TIMEOUT_MS);
      }),
    ]);
    healthyUntil = Date.now() + HEALTHY_TTL_MS;
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Public liveness probe for uptime monitors and deploy checks. */
export async function GET() {
  const [database, storage] = await Promise.all([databaseIsHealthy(), storageIsWritable()]);
  return Response.json(
    {
      ok: database,
      checks: { database: database ? "ok" : "error", storage: storage ? "ok" : "error" },
      timestamp: new Date().toISOString(),
    },
    { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
