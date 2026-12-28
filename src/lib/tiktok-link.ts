/** Accepts only https links on TikTok domains (including short links). Anything else is rejected before any request. */
export function normalizeTikTokUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  const isTikTok = host === "tiktok.com" || host.endsWith(".tiktok.com");
  return isTikTok ? url.toString() : null;
}

const TIKTOK_HANDLE = /^[A-Za-z0-9._]{2,24}$/;

/**
 * Reads a TikTok handle from a profile link (https://www.tiktok.com/@handle)
 * or from a bare "@handle". Returns the handle without the leading "@".
 */
export function parseTikTokHandle(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed.includes("/")) {
    const bare = trimmed.replace(/^@/, "");
    return TIKTOK_HANDLE.test(bare) ? bare : null;
  }
  const url = normalizeTikTokUrl(trimmed);
  if (!url) return null;
  const match = new URL(url).pathname.match(/^\/@([A-Za-z0-9._]{2,24})\/?$/);
  return match ? match[1] : null;
}

/** Media hosts we are willing to fetch from. Prevents the proxy from being used to reach arbitrary URLs. */
const MEDIA_HOST =
  /(^|\.)(tiktokcdn[a-z0-9-]*\.com|tiktokv\.(com|us|eu)|muscdn\.com|tikwm\.com)$|^v[0-9][a-z0-9-]*(\.[a-z]{2})?\.tiktok\.com$/i;

export function isAllowedMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && MEDIA_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

/** Builds a safe, readable file name: "<author>-<title>.<ext>", max 80 characters before the extension. */
export function buildFileName(
  parts: { author: string; title: string; index?: number; fallback?: string },
  ext: string,
): string {
  const clean = (s: string) =>
    s
      .normalize("NFC")
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const base =
    [clean(parts.author), clean(parts.title)].filter(Boolean).join(" - ").slice(0, 80).trim() ||
    parts.fallback ||
    "tiktok";
  const suffix = parts.index !== undefined ? `-${parts.index + 1}` : "";
  return `${base}${suffix}.${ext}`;
}
