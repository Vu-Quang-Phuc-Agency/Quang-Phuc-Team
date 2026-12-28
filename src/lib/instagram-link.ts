const ALLOWED_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "instagr.am",
  "www.instagr.am",
]);

const SHORTCODE_RE = /^[A-Za-z0-9_-]{5,40}$/;
const USERNAME_RE = /^[A-Za-z0-9._]{1,30}$/;
const SHARE_SEGMENT_RE = /^[A-Za-z0-9_-]{1,64}$/;
const RESERVED_FIRST_SEGMENTS = new Set([
  "stories",
  "explore",
  "accounts",
  "direct",
  "share",
  "p",
  "reel",
  "reels",
  "tv",
]);

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** CDN hosts Instagram serves post images from. Used to prevent SSRF on every fetch & redirect hop. */
const INSTAGRAM_MEDIA_HOST = /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i;

export type InstagramPostKind = "p" | "reel" | "tv";

export type ParsedInstagramUrl =
  { kind: InstagramPostKind; shortcode: string; canonicalUrl: string } | { kind: "share"; canonicalUrl: string };

export function isInstagramHost(hostname: string): boolean {
  return ALLOWED_INSTAGRAM_HOSTS.has(hostname.toLowerCase());
}

function parseCandidateUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const candidate = /^(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\//i.test(trimmed) ? `https://${trimmed}` : trimmed;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  return isInstagramHost(url.hostname) ? url : null;
}

/** True when the input points to an Instagram domain (even if the path is not a downloadable post). */
export function isInstagramUrl(input: string): boolean {
  return parseCandidateUrl(input) !== null;
}

function normalizeKind(segment: string): InstagramPostKind | null {
  if (segment === "p") return "p";
  if (segment === "reel" || segment === "reels") return "reel";
  if (segment === "tv") return "tv";
  return null;
}

/**
 * Accepts public Instagram post, carousel, reel, IGTV, or mobile share links over HTTPS.
 * Strips tracking query parameters and returns a canonical URL.
 */
export function parseInstagramUrl(input: string): ParsedInstagramUrl | null {
  const url = parseCandidateUrl(input);
  if (!url) return null;

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length < 2) return null;

  // Format 1: /p/{shortcode}/, /reel/{shortcode}/, /reels/{shortcode}/, /tv/{shortcode}/
  const directKind = normalizeKind(segments[0]!);
  if (directKind) {
    const shortcode = segments[1]!;
    if (!SHORTCODE_RE.test(shortcode)) return null;
    return {
      kind: directKind,
      shortcode,
      canonicalUrl: `https://www.instagram.com/${directKind}/${shortcode}/`,
    };
  }

  // Format 2: /{username}/p/{shortcode}/ or /{username}/reel/{shortcode}/
  if (segments.length >= 3 && !RESERVED_FIRST_SEGMENTS.has(segments[0]!.toLowerCase())) {
    const username = segments[0]!;
    const nestedKind = normalizeKind(segments[1]!);
    const shortcode = segments[2]!;
    if (nestedKind && USERNAME_RE.test(username) && SHORTCODE_RE.test(shortcode)) {
      return {
        kind: nestedKind,
        shortcode,
        canonicalUrl: `https://www.instagram.com/${nestedKind}/${shortcode}/`,
      };
    }
  }

  // Format 3: /share/{code} or /share/p/{code} or /share/reel/{code}
  if (segments[0] === "share" && segments.length <= 3) {
    const rest = segments.slice(1);
    if (rest.every((part) => SHARE_SEGMENT_RE.test(part)) && rest[rest.length - 1]!.length >= 4) {
      return {
        kind: "share",
        canonicalUrl: `https://www.instagram.com/share/${rest.join("/")}/`,
      };
    }
  }

  return null;
}

export function normalizeInstagramUrl(input: string): string | null {
  return parseInstagramUrl(input)?.canonicalUrl ?? null;
}

/** Converts an Instagram shortcode to its numeric media ID for the v1 media info endpoint. */
export function shortcodeToMediaId(shortcode: string): string | null {
  if (!SHORTCODE_RE.test(shortcode)) return null;
  // Standard public shortcodes are 11 chars; longer codes keep the media ID in the first 11 chars.
  const core = shortcode.slice(0, 11);
  let id = BigInt(0);
  const shift = BigInt(6);
  for (const ch of core) {
    const idx = BASE64_ALPHABET.indexOf(ch);
    if (idx === -1) return null;
    id = (id << shift) + BigInt(idx);
  }
  return id.toString();
}

/** Allows only HTTPS URLs hosted on Instagram / Meta image CDNs. */
export function isAllowedInstagramMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && INSTAGRAM_MEDIA_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

/**
 * Extracts a clean `sessionid` cookie value from either a raw value or a pasted Cookie header.
 * Returns null if the input contains control characters or is malformed.
 */
export function extractInstagramSessionId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/[\r\n\u0000-\u001f]/.test(trimmed)) return null;

  let value = trimmed;
  const match = trimmed.match(/(?:^|[;\s])sessionid\s*=\s*([^;\s]+)/i);
  if (match?.[1]) {
    value = match[1];
  } else if (trimmed.includes(";") || trimmed.includes(" ")) {
    return null;
  }

  value = value.replace(/^["']|["']$/g, "");
  if (value.length < 10 || value.length > 500) return null;
  if (!/^[A-Za-z0-9._:%-]+$/.test(value)) return null;
  return value;
}
