import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/**
 * Checks the bearer key the CapCut tool and scan station send (docs/03-conventions.md).
 * "off" when TREND_INGEST_TOKEN is unset: callers answer 404 so the routes look absent.
 * Hashing both sides first gives equal lengths for the constant-time compare.
 */
export function checkIngestToken(request: Request): "off" | "invalid" | "ok" {
  const expected = env.TREND_INGEST_TOKEN;
  if (!expected) return "off";
  const header = request.headers.get("authorization");
  const given = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!given) return "invalid";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b) ? "ok" : "invalid";
}
