import "server-only";
import { headers } from "next/headers";

/** Best-effort client IP for public rate limits (proxy headers are set by the hosting platform). */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}
