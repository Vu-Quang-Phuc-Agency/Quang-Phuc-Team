import "server-only";
import { headers } from "next/headers";

/** The first address in `x-forwarded-for` is written by the visitor; Cloudflare always overwrites its own header. */
export function clientIpFrom(h: Pick<Headers, "get">): string {
  const forwarded = h.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return h.get("cf-connecting-ip")?.trim() || forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

/** Best-effort client IP for public rate limits. */
export async function getClientIp(): Promise<string> {
  return clientIpFrom(await headers());
}
