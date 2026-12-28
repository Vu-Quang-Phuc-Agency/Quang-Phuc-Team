import "server-only";
import { AppError } from "@/lib/errors";
import {
  isAllowedInstagramMediaUrl,
  isInstagramHost,
  parseInstagramUrl,
  shortcodeToMediaId,
  type InstagramPostKind,
  type ParsedInstagramUrl,
} from "@/lib/instagram-link";

export type InstagramVideoItem = {
  url: string;
  cover: string | null;
  durationSec: number | null;
};

/** Resolved photos and/or videos from one Instagram post, carousel, or Reel. */
export type InstagramMediaInfo = {
  canonicalUrl: string;
  title: string;
  author: string;
  cover: string | null;
  durationSec: number | null;
  images: string[];
  videos: InstagramVideoItem[];
};

/** Provider interface so a paid API adapter can be swapped in later without touching UI. */
export interface InstagramProvider {
  readonly name: string;
  resolve(url: string, options?: { sessionId?: string }): Promise<InstagramMediaInfo>;
}

const REQUEST_TIMEOUT_MS = 20_000;
const MAX_SHARE_REDIRECTS = 5;
const IG_WEB_APP_ID = "936619743392459";
const IG_GRAPHQL_DOC_IDS = ["8845758582119845", "10015901848480474"] as const;

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

type ImageCandidate = {
  url?: string;
  width?: number;
  height?: number;
};

type VideoVersion = {
  url?: string;
  width?: number;
  height?: number;
  type?: number;
};

type RestSlideItem = {
  __typename?: string;
  media_type?: number;
  display_uri?: string;
  video_url?: string;
  video_duration?: number;
  image_versions2?: { candidates?: ImageCandidate[] };
  video_versions?: VideoVersion[];
};

type RestMediaItem = RestSlideItem & {
  user?: { username?: string; full_name?: string };
  caption?: { text?: string } | null;
  carousel_media?: RestSlideItem[];
  if_not_gated_logged_out?: RestMediaItem;
};

type GraphqlResource = {
  src?: string;
  config_width?: number;
  config_height?: number;
};

type GraphqlMediaNode = {
  is_video?: boolean;
  display_url?: string;
  display_resources?: GraphqlResource[];
  video_url?: string;
  video_duration?: number;
  owner?: { username?: string; full_name?: string };
  edge_media_to_caption?: { edges?: Array<{ node?: { text?: string } }> };
  edge_sidecar_to_children?: { edges?: Array<{ node?: GraphqlMediaNode }> };
};

type ExtractedPost = {
  title: string;
  author: string;
  cover: string | null;
  durationSec: number | null;
  images: string[];
  videos: InstagramVideoItem[];
};

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const num = Number(code);
      return Number.isFinite(num) && num >= 0 && num <= 0x10ffff ? String.fromCodePoint(num) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => {
      const num = Number.parseInt(code, 16);
      return Number.isFinite(num) && num >= 0 && num <= 0x10ffff ? String.fromCodePoint(num) : "";
    });
}

function cleanText(value: string | null | undefined, maxLen = 200): string {
  return decodeHtmlEntities(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function validDuration(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function allowedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = decodeHtmlEntities(raw).trim();
  return cleaned && isAllowedInstagramMediaUrl(cleaned) ? cleaned : null;
}

function dedupeAllowedUrls(urls: Array<string | null | undefined>): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    const cleaned = allowedUrl(raw);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}

function dedupeVideos(items: InstagramVideoItem[]): InstagramVideoItem[] {
  const result: InstagramVideoItem[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const url = allowedUrl(item.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    result.push({
      url,
      cover: allowedUrl(item.cover),
      durationSec: validDuration(item.durationSec),
    });
  }
  return result;
}

function pickBestCandidate(candidates: ImageCandidate[] | undefined): string | null {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  let bestUrl: string | null = null;
  let bestArea = -1;
  for (const item of candidates) {
    const url = allowedUrl(item?.url);
    if (!url) continue;
    const area = (item.width ?? 0) * (item.height ?? 0);
    if (area > bestArea || bestUrl === null) {
      bestArea = area;
      bestUrl = url;
    }
  }
  return bestUrl;
}

function pickBestVideoVersion(versions: VideoVersion[] | undefined): string | null {
  if (!Array.isArray(versions) || versions.length === 0) return null;
  let bestUrl: string | null = null;
  let bestArea = -1;
  for (const item of versions) {
    const url = allowedUrl(item?.url);
    if (!url) continue;
    const area = (item.width ?? 0) * (item.height ?? 0);
    // Keep the first valid version when dimensions are omitted (Instagram puts highest-bitrate MP4 first).
    if (bestUrl === null || (area > 0 && area > bestArea)) {
      bestArea = area;
      bestUrl = url;
    }
  }
  return bestUrl;
}

function pickBestGraphqlUrl(node: GraphqlMediaNode | undefined): string | null {
  if (!node) return null;
  if (Array.isArray(node.display_resources) && node.display_resources.length > 0) {
    let bestUrl: string | null = null;
    let bestArea = -1;
    for (const res of node.display_resources) {
      const url = allowedUrl(res?.src);
      if (!url) continue;
      const area = (res.config_width ?? 0) * (res.config_height ?? 0);
      if (area > bestArea || bestUrl === null) {
        bestArea = area;
        bestUrl = url;
      }
    }
    if (bestUrl) return bestUrl;
  }
  return allowedUrl(node.display_url);
}

function pickRestSlideImageUrl(slide: RestSlideItem): string | null {
  return pickBestCandidate(slide.image_versions2?.candidates) ?? allowedUrl(slide.display_uri);
}

function pickRestSlideVideoUrl(slide: RestSlideItem): string | null {
  return pickBestVideoVersion(slide.video_versions) ?? allowedUrl(slide.video_url);
}

function extractFromRestItem(rawItem: RestMediaItem | undefined): ExtractedPost | null {
  if (!rawItem || typeof rawItem !== "object") return null;
  const item = rawItem.if_not_gated_logged_out ?? rawItem;

  const author = cleanText(item.user?.username || item.user?.full_name, 80);
  const title = cleanText(item.caption?.text);

  const carousel = Array.isArray(item.carousel_media) ? item.carousel_media : [];
  const rawImages: Array<string | null> = [];
  const rawVideos: InstagramVideoItem[] = [];
  let firstCover: string | null = null;

  if (carousel.length > 0) {
    for (const slide of carousel) {
      if (!slide || typeof slide !== "object") continue;
      const slideImage = pickRestSlideImageUrl(slide);
      const slideVideo = pickRestSlideVideoUrl(slide);
      if (!firstCover && slideImage) firstCover = slideImage;

      if (slideVideo) {
        rawVideos.push({
          url: slideVideo,
          cover: slideImage,
          durationSec: validDuration(slide.video_duration),
        });
      } else if (slideImage) {
        rawImages.push(slideImage);
      }
    }
  } else {
    const itemImage = pickRestSlideImageUrl(item);
    const itemVideo = pickRestSlideVideoUrl(item);
    firstCover = itemImage;
    if (itemVideo) {
      rawVideos.push({
        url: itemVideo,
        cover: itemImage,
        durationSec: validDuration(item.video_duration),
      });
    } else if (itemImage) {
      rawImages.push(itemImage);
    }
  }

  const images = dedupeAllowedUrls(rawImages);
  const videos = dedupeVideos(rawVideos);
  if (images.length === 0 && videos.length === 0) return null;

  return {
    title,
    author,
    cover: firstCover ?? images[0] ?? videos[0]?.cover ?? null,
    durationSec: videos.length === 1 ? (videos[0]?.durationSec ?? validDuration(item.video_duration)) : null,
    images,
    videos,
  };
}

/** Parses Instagram REST API v1 (`items[0]`) and Polaris SSR (`xig_polaris_media`) payloads. Exported for unit tests. */
export function extractFromRestPayload(payload: unknown): ExtractedPost | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as {
    items?: RestMediaItem[];
    graphql?: { shortcode_media?: GraphqlMediaNode };
    xig_polaris_media?: RestMediaItem;
  };
  if (record.graphql?.shortcode_media) {
    return extractFromGraphqlMedia(record.graphql.shortcode_media);
  }
  if (record.xig_polaris_media) {
    return extractFromRestItem(record.xig_polaris_media);
  }
  const item = Array.isArray(record.items) ? record.items[0] : (record as RestMediaItem);
  return extractFromRestItem(item);
}

/** Parses Instagram GraphQL (`xdt_shortcode_media` / `shortcode_media`) nodes. Exported for unit tests. */
export function extractFromGraphqlMedia(media: unknown): ExtractedPost | null {
  if (!media || typeof media !== "object") return null;
  const node = media as GraphqlMediaNode;
  const author = cleanText(node.owner?.username || node.owner?.full_name, 80);
  const title = cleanText(node.edge_media_to_caption?.edges?.[0]?.node?.text);

  const children = node.edge_sidecar_to_children?.edges ?? [];
  const rawImages: Array<string | null> = [];
  const rawVideos: InstagramVideoItem[] = [];
  let firstCover: string | null = null;

  if (children.length > 0) {
    for (const edge of children) {
      const child = edge?.node;
      if (!child) continue;
      const childImage = pickBestGraphqlUrl(child);
      const childVideo = allowedUrl(child.video_url);
      if (!firstCover && childImage) firstCover = childImage;

      if (childVideo) {
        rawVideos.push({
          url: childVideo,
          cover: childImage,
          durationSec: validDuration(child.video_duration),
        });
      } else if (childImage) {
        rawImages.push(childImage);
      }
    }
  } else {
    const nodeImage = pickBestGraphqlUrl(node);
    const nodeVideo = allowedUrl(node.video_url);
    firstCover = nodeImage;
    if (nodeVideo) {
      rawVideos.push({
        url: nodeVideo,
        cover: nodeImage,
        durationSec: validDuration(node.video_duration),
      });
    } else if (nodeImage) {
      rawImages.push(nodeImage);
    }
  }

  const images = dedupeAllowedUrls(rawImages);
  const videos = dedupeVideos(rawVideos);
  if (images.length === 0 && videos.length === 0) return null;

  return {
    title,
    author,
    cover: firstCover ?? images[0] ?? videos[0]?.cover ?? null,
    durationSec: videos.length === 1 ? (videos[0]?.durationSec ?? validDuration(node.video_duration)) : null,
    images,
    videos,
  };
}

/**
 * Iteratively extracts a balanced JSON object starting at `{` after `marker`.
 * Bounded scan prevents backtracking issues on large HTML pages.
 */
function extractBalancedJsonObject(source: string, startIndex: number, maxScan = 600_000): unknown | null {
  let i = startIndex;
  const limit = Math.min(source.length, startIndex + maxScan);
  while (i < limit && /\s/.test(source[i]!)) i += 1;
  if (source[i] !== "{") return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let pos = i; pos < limit; pos += 1) {
    const ch = source[pos]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(source.slice(i, pos + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** Parses a JSON string literal starting at `quoteIndex` (the opening `"`). */
function parseJsonStringAt(source: string, quoteIndex: number, maxScan = 800_000): unknown | null {
  if (source[quoteIndex] !== '"') return null;
  let escaped = false;
  const limit = Math.min(source.length, quoteIndex + maxScan);
  for (let end = quoteIndex + 1; end < limit; end += 1) {
    const ch = source[end]!;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      try {
        const unescaped = JSON.parse(source.slice(quoteIndex, end + 1)) as unknown;
        if (typeof unescaped === "string") return JSON.parse(unescaped);
      } catch {
        return null;
      }
      return null;
    }
  }
  return null;
}

/** Extracts a JS double-quoted string literal containing escaped JSON (used in Instagram embed scripts). */
function extractEscapedJsonStringContaining(html: string, needle: string): unknown | null {
  const hit = html.indexOf(needle);
  if (hit === -1) return null;

  // Walk backwards to find the opening unescaped `"` of the JS string literal.
  let start = hit;
  while (start > 0 && hit - start < 400) {
    if (html[start] === '"' && html[start - 1] !== "\\") break;
    start -= 1;
  }
  return parseJsonStringAt(html, start);
}

function extractMediaFromScripts(html: string): ExtractedPost | null {
  // 0. `"contextJSON":"{...\"gql_data\":{\"shortcode_media\":...}}"` in Instagram's embed HTML.
  const ctxMarker = '"contextJSON":';
  const ctxIdx = html.indexOf(ctxMarker);
  if (ctxIdx !== -1) {
    let quotePos = ctxIdx + ctxMarker.length;
    while (quotePos < html.length && /\s/.test(html[quotePos]!)) quotePos += 1;
    const parsed = parseJsonStringAt(html, quotePos);
    if (parsed && typeof parsed === "object") {
      const obj = parsed as { gql_data?: { shortcode_media?: unknown } };
      const extracted = extractFromGraphqlMedia(obj.gql_data?.shortcode_media);
      if (extracted) return extracted;
    }
  }

  // 1. Escaped JSON string in Instagram's PolarisEmbedSimple payload (`"{\"gql_data\":{\"shortcode_media\":..."`).
  for (const needle of ['\\"gql_data\\":{', '\\"shortcode_media\\":{', '\\"xdt_shortcode_media\\":{']) {
    const parsed = extractEscapedJsonStringContaining(html, needle);
    if (parsed && typeof parsed === "object") {
      const obj = parsed as {
        gql_data?: { shortcode_media?: unknown };
        shortcode_media?: unknown;
        xdt_shortcode_media?: unknown;
      };
      const media = obj.gql_data?.shortcode_media ?? obj.xdt_shortcode_media ?? obj.shortcode_media;
      const extracted = extractFromGraphqlMedia(media);
      if (extracted) return extracted;
    }
  }

  // 2. Direct GraphQL JSON object inside <script> tags.
  for (const marker of ['"xdt_shortcode_media":', '"shortcode_media":']) {
    let searchFrom = 0;
    while (searchFrom < html.length) {
      const idx = html.indexOf(marker, searchFrom);
      if (idx === -1) break;
      const obj = extractBalancedJsonObject(html, idx + marker.length);
      const extracted = extractFromGraphqlMedia(obj);
      if (extracted) return extracted;
      searchFrom = idx + marker.length;
    }
  }

  // 3. Polaris SSR JSON (`"xig_polaris_media":{...}`) returned to public preview crawlers.
  const polarisMarker = '"xig_polaris_media":';
  let searchFrom = 0;
  while (searchFrom < html.length) {
    const idx = html.indexOf(polarisMarker, searchFrom);
    if (idx === -1) break;
    const obj = extractBalancedJsonObject(html, idx + polarisMarker.length);
    const extracted = extractFromRestPayload(obj ? { xig_polaris_media: obj } : null);
    if (extracted) return extracted;
    searchFrom = idx + polarisMarker.length;
  }

  return null;
}

/** Parses Instagram `/p/{shortcode}/embed/captioned/` HTML. Exported for unit tests. */
export function extractFromEmbedHtml(html: string): ExtractedPost | null {
  const fromScripts = extractMediaFromScripts(html);
  if (fromScripts) return fromScripts;

  // Fallback to rendered HTML inside embed page.
  const imgMatches = [...html.matchAll(/<img\b[^>]*class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/gi)];
  const rawImages: string[] = [];
  for (const match of imgMatches) {
    const src = match[0].match(/\bsrc="([^"]+)"/i)?.[1];
    if (src) rawImages.push(src);
  }
  const images = dedupeAllowedUrls(rawImages);

  const videoMatches = [...html.matchAll(/<(?:video|source)\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)];
  const rawVideos = videoMatches
    .map((m) => allowedUrl(m[1]))
    .filter((u): u is string => u !== null)
    .map((url) => ({ url, cover: images[0] ?? null, durationSec: null }));
  const videos = dedupeVideos(rawVideos);

  if (images.length === 0 && videos.length === 0) return null;

  const author = cleanText(html.match(/class="[^"]*UsernameText[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1], 80);
  const captionBlock =
    html.match(
      /<div\b[^>]*class="[^"]*\bCaption\b[^"]*"[^>]*>([\s\S]*?)(?:<div\b[^>]*class="[^"]*CaptionComments|<\/div>)/i,
    )?.[1] ?? "";
  // Strip the username link from the embed caption.
  const title = cleanText(captionBlock.replace(/<a[^>]*class="[^"]*CaptionUsername[^"]*"[^>]*>[\s\S]*?<\/a>/gi, ""));
  return {
    title,
    author,
    cover: images[0] ?? null,
    durationSec: null,
    images: videos.length > 0 ? [] : images,
    videos,
  };
}

function readMetaContent(html: string, attrName: "property" | "name", attrValue: string): string {
  const pattern = new RegExp(
    `<meta\\b[^>]*\\b${attrName}=["']${attrValue}["'][^>]*\\bcontent=["']([^"']+)["'][^>]*>|<meta\\b[^>]*\\bcontent=["']([^"']+)["'][^>]*\\b${attrName}=["']${attrValue}["'][^>]*>`,
    "i",
  );
  const match = html.match(pattern);
  return match?.[1] ?? match?.[2] ?? "";
}

/** Parses direct Instagram post HTML (embedded JSON or OpenGraph fallback). Exported for unit tests. */
export function extractFromPageHtml(html: string): ExtractedPost | null {
  const fromScripts = extractMediaFromScripts(html);
  if (fromScripts) return fromScripts;

  const ogImage = allowedUrl(readMetaContent(html, "property", "og:image"));
  const ogVideo = allowedUrl(
    readMetaContent(html, "property", "og:video:secure_url") || readMetaContent(html, "property", "og:video"),
  );
  if (!ogImage && !ogVideo) return null;

  const ogTitle = decodeHtmlEntities(readMetaContent(html, "property", "og:title"));
  const ogDesc = decodeHtmlEntities(readMetaContent(html, "property", "og:description"));

  // Typical og:title: `Name (@username) on Instagram: "caption"` or `username on Instagram: "caption"`
  const handleMatch =
    ogTitle.match(/\(@([A-Za-z0-9._]{1,30})\)/) ?? ogTitle.match(/^([A-Za-z0-9._]{1,30})\s+on\s+Instagram/i);
  const author = cleanText(handleMatch?.[1], 80);
  const quotedCaption = ogTitle.match(/on Instagram:\s*["“]([\s\S]*?)["”]\s*$/i)?.[1] ?? ogDesc;
  const title = cleanText(quotedCaption);

  if (ogVideo) {
    return {
      title,
      author,
      cover: ogImage,
      durationSec: null,
      images: [],
      videos: [{ url: ogVideo, cover: ogImage, durationSec: null }],
    };
  }

  return {
    title,
    author,
    cover: ogImage,
    durationSec: null,
    images: ogImage ? [ogImage] : [],
    videos: [],
  };
}

function buildCookieHeader(sessionId: string | undefined): Record<string, string> {
  return sessionId ? { Cookie: `sessionid=${sessionId}` } : {};
}

async function safeFetch(url: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

/** Resolves an Instagram `/share/...` link by manually following redirects on Instagram hosts only. */
async function resolveShareLink(
  shareUrl: string,
  sessionId?: string,
): Promise<Extract<ParsedInstagramUrl, { kind: InstagramPostKind }>> {
  let current = shareUrl;
  for (let hop = 0; hop <= MAX_SHARE_REDIRECTS; hop += 1) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(current);
    } catch {
      throw new AppError("VALIDATION_ERROR", "Link chia sẻ Instagram không hợp lệ.");
    }
    if (parsedUrl.protocol !== "https:" || !isInstagramHost(parsedUrl.hostname)) {
      throw new AppError("UPSTREAM_ERROR", "Link Instagram chuyển hướng ra ngoài Instagram.");
    }

    // If Instagram redirected to login with ?next=/p/SHORTCODE/, recover the shortcode directly.
    if (parsedUrl.pathname.startsWith("/accounts/login")) {
      const next = parsedUrl.searchParams.get("next");
      if (next && next.startsWith("/")) {
        const recovered = parseInstagramUrl(`https://www.instagram.com${next}`);
        if (recovered && recovered.kind !== "share") return recovered;
      }
      break;
    }

    const direct = parseInstagramUrl(current);
    if (direct && direct.kind !== "share") return direct;

    const response = await safeFetch(current, {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8",
        ...buildCookieHeader(sessionId),
      },
    });
    if (!response) {
      throw new AppError("UPSTREAM_ERROR", "Không kết nối được Instagram. Hãy thử lại sau.");
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) break;
      current = new URL(location, current).toString();
      continue;
    }

    // Some share pages return 200 with canonical link in HTML.
    if (response.ok) {
      const html = await response.text();
      const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1];
      if (canonical) {
        const resolved = parseInstagramUrl(canonical);
        if (resolved && resolved.kind !== "share") return resolved;
      }
    }
    break;
  }

  throw new AppError(
    "NOT_FOUND",
    "Không mở được link chia sẻ Instagram này. Hãy thử sao chép lại link bài đăng dạng instagram.com/p/... hoặc /reel/...",
  );
}

async function fetchViaRestApi(
  shortcode: string,
  sessionId: string,
): Promise<{ post: ExtractedPost | null; hit: boolean }> {
  const mediaId = shortcodeToMediaId(shortcode);
  if (!mediaId) return { post: null, hit: false };

  const response = await safeFetch(`https://i.instagram.com/api/v1/media/${mediaId}/info/`, {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "application/json",
      "X-IG-App-ID": IG_WEB_APP_ID,
      Referer: `https://www.instagram.com/p/${shortcode}/`,
      ...buildCookieHeader(sessionId),
    },
  });
  if (!response) return { post: null, hit: false };
  if (!response.ok) return { post: null, hit: true };
  const json = await response.json().catch(() => null);
  return { post: extractFromRestPayload(json), hit: true };
}

async function fetchViaWebJson(
  shortcode: string,
  sessionId: string,
): Promise<{ post: ExtractedPost | null; hit: boolean }> {
  const response = await safeFetch(`https://www.instagram.com/p/${shortcode}/?__a=1&__d=dis`, {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "application/json",
      "X-IG-App-ID": IG_WEB_APP_ID,
      "X-Requested-With": "XMLHttpRequest",
      Referer: `https://www.instagram.com/p/${shortcode}/`,
      ...buildCookieHeader(sessionId),
    },
  });
  if (!response) return { post: null, hit: false };
  if (!response.ok) return { post: null, hit: true };
  const json = await response.json().catch(() => null);
  return { post: extractFromRestPayload(json), hit: true };
}

async function fetchViaGraphql(
  shortcode: string,
  sessionId?: string,
): Promise<{ post: ExtractedPost | null; hit: boolean }> {
  let anyHit = false;
  for (const docId of IG_GRAPHQL_DOC_IDS) {
    const body = new URLSearchParams({
      variables: JSON.stringify({ shortcode }),
      doc_id: docId,
      lsd: "AVqbxe3J_YA",
    });
    const response = await safeFetch("https://www.instagram.com/graphql/query", {
      method: "POST",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "*/*",
        "Content-Type": "application/x-www-form-urlencoded",
        "X-IG-App-ID": IG_WEB_APP_ID,
        "X-FB-LSD": "AVqbxe3J_YA",
        "X-ASBD-ID": "129477",
        "Sec-Fetch-Site": "same-origin",
        Origin: "https://www.instagram.com",
        Referer: `https://www.instagram.com/p/${shortcode}/`,
        ...buildCookieHeader(sessionId),
      },
      body: body.toString(),
    });
    if (!response) continue;
    anyHit = true;
    if (!response.ok) continue;
    const json = (await response.json().catch(() => null)) as {
      data?: { xdt_shortcode_media?: unknown; shortcode_media?: unknown };
    } | null;
    const media = json?.data?.xdt_shortcode_media ?? json?.data?.shortcode_media;
    const post = extractFromGraphqlMedia(media);
    if (post) return { post, hit: true };
  }
  return { post: null, hit: anyHit };
}

async function fetchViaEmbed(
  shortcode: string,
  sessionId?: string,
): Promise<{ post: ExtractedPost | null; hit: boolean }> {
  // Top-level navigation headers (Sec-Fetch-Site: none, no same-origin Referer) make Instagram serve full SSR embed HTML.
  const response = await safeFetch(`https://www.instagram.com/p/${shortcode}/embed/captioned/`, {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
      "Upgrade-Insecure-Requests": "1",
      ...buildCookieHeader(sessionId),
    },
  });
  if (!response) return { post: null, hit: false };
  if (!response.ok) return { post: null, hit: true };
  const html = await response.text();
  return { post: extractFromEmbedHtml(html), hit: true };
}

async function fetchViaCrawlerPage(
  shortcode: string,
  kind: InstagramPostKind,
): Promise<{ post: ExtractedPost | null; hit: boolean }> {
  const response = await safeFetch(`https://www.instagram.com/${kind}/${shortcode}/`, {
    headers: {
      "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      Accept: "text/html",
    },
  });
  if (!response) return { post: null, hit: false };
  if (!response.ok) return { post: null, hit: true };
  const html = await response.text();
  return { post: extractFromPageHtml(html), hit: true };
}

async function fetchViaPageHtml(
  shortcode: string,
  kind: InstagramPostKind,
  sessionId?: string,
): Promise<{ post: ExtractedPost | null; hit: boolean }> {
  const response = await safeFetch(`https://www.instagram.com/${kind}/${shortcode}/`, {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8",
      ...buildCookieHeader(sessionId),
    },
  });
  if (!response) return { post: null, hit: false };
  if (!response.ok) return { post: null, hit: true };
  const html = await response.text();
  return { post: extractFromPageHtml(html), hit: true };
}

function toMediaInfo(canonicalUrl: string, post: ExtractedPost): InstagramMediaInfo {
  return {
    canonicalUrl,
    title: post.title,
    author: post.author,
    cover: post.cover ?? post.images[0] ?? post.videos[0]?.cover ?? null,
    durationSec: post.durationSec,
    images: post.images,
    videos: post.videos,
  };
}

export class FreeInstagramProvider implements InstagramProvider {
  readonly name = "free";

  async resolve(url: string, options?: { sessionId?: string }): Promise<InstagramMediaInfo> {
    const parsed = parseInstagramUrl(url);
    if (!parsed) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Link Instagram chưa đúng. Hãy dán link bài đăng hoặc reel (instagram.com/p/... hoặc /reel/...).",
        { url: "Link Instagram chưa đúng." },
      );
    }

    const sessionId = options?.sessionId?.trim() || undefined;
    const resolvedTarget = parsed.kind === "share" ? await resolveShareLink(parsed.canonicalUrl, sessionId) : parsed;
    const { kind, shortcode, canonicalUrl } = resolvedTarget;
    const expectsVideo = kind === "reel" || kind === "tv";

    const strategies: Array<() => Promise<{ post: ExtractedPost | null; hit: boolean }>> = [];
    if (sessionId) {
      strategies.push(() => fetchViaRestApi(shortcode, sessionId));
      strategies.push(() => fetchViaWebJson(shortcode, sessionId));
      strategies.push(() => fetchViaGraphql(shortcode, sessionId));
    }
    strategies.push(() => fetchViaEmbed(shortcode, sessionId));
    strategies.push(() => fetchViaCrawlerPage(shortcode, kind));
    if (!sessionId) {
      strategies.push(() => fetchViaGraphql(shortcode));
    }
    strategies.push(() => fetchViaPageHtml(shortcode, kind, sessionId));

    let anyNetworkResponse = false;
    let fallbackPost: ExtractedPost | null = null;

    for (const run of strategies) {
      const { post, hit } = await run();
      if (hit) anyNetworkResponse = true;
      if (!post || (post.images.length === 0 && post.videos.length === 0)) continue;

      // For /reel/ and /tv/ links, keep trying remaining strategies if an earlier one only returned a cover image.
      if (expectsVideo && post.videos.length === 0) {
        if (!fallbackPost) fallbackPost = post;
        continue;
      }

      return toMediaInfo(canonicalUrl, post);
    }

    if (fallbackPost) {
      return toMediaInfo(canonicalUrl, fallbackPost);
    }

    if (!anyNetworkResponse) {
      throw new AppError("UPSTREAM_ERROR", "Không kết nối được Instagram. Hãy thử lại sau.");
    }

    throw new AppError(
      "NOT_FOUND",
      sessionId
        ? "Không tìm thấy ảnh hoặc video. Bài đăng có thể đã xóa, đang riêng tư hoặc cookie Instagram đã hết hạn."
        : "Không lấy được nội dung từ bài đăng này. Bài có thể đang riêng tư hoặc Instagram đang yêu cầu đăng nhập (admin có thể cấu hình cookie sessionid trong Cài đặt).",
    );
  }
}

export function getInstagramProvider(): InstagramProvider {
  return new FreeInstagramProvider();
}

const CACHE_TTL_MS = 10 * 60_000;
const cache = new Map<string, { value: InstagramMediaInfo; expires: number }>();

export function clearInstagramCache() {
  cache.clear();
}

export async function resolveInstagramCached(
  url: string,
  options?: { sessionId?: string },
): Promise<InstagramMediaInfo> {
  const key = `${url}|${options?.sessionId ? "auth" : "anon"}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.value;

  const value = await getInstagramProvider().resolve(url, options);
  cache.set(key, { value, expires: now + CACHE_TTL_MS });
  // Also cache under the resolved canonical URL when the input was a /share/ link.
  const canonicalKey = `${value.canonicalUrl}|${options?.sessionId ? "auth" : "anon"}`;
  if (canonicalKey !== key) {
    cache.set(canonicalKey, { value, expires: now + CACHE_TTL_MS });
  }
  for (const [entryKey, entry] of cache) if (entry.expires <= now) cache.delete(entryKey);
  return value;
}
