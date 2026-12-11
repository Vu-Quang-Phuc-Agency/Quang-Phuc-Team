import "server-only";
import { AppError } from "@/lib/errors";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const REQUEST_TIMEOUT_MS = 25_000;
const PAGE_SIZE = 100;
const SHORT_LINK_HOSTS = new Set(["pin.it", "www.pin.it"]);
export const PINTEREST_IMPORT_LIMIT = 200;
const PINTEREST_SCAN_LIMIT = 1_000;

export type PinterestImage = {
  sourceKey: string;
  imageUrl: string;
  title: string;
  sourceUrl: string;
};

export type PinterestFeedResult = {
  sourceUrl: string;
  title: string;
  images: PinterestImage[];
  truncated: boolean;
  kind: "board" | "profile";
};

type PinterestPin = {
  image_signature?: string;
  title?: string;
  grid_title?: string;
  seo_alt_text?: string;
  auto_alt_text?: string;
  description?: string;
  seo_url?: string;
  images?: Record<string, { url?: string; width?: number; height?: number } | undefined>;
};

type PinterestUser = {
  id?: string;
  username?: string;
  full_name?: string;
  pin_count?: number;
};

type PinterestProps = {
  initialReduxState?: {
    boards?: Record<string, { id?: string; name?: string; url?: string } | undefined>;
    users?: Record<string, PinterestUser | undefined>;
  };
};

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function plainText(value: string | undefined, fallback: string): string {
  const text = decodeEntities(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (text || fallback).slice(0, 160);
}

function pinterestHost(hostname: string): boolean {
  return hostname === "pinterest.com" || hostname.endsWith(".pinterest.com");
}

/** Accepts a board/profile/short URL, adds https:// when omitted, and strips tracking data. */
export function normalizePinterestUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new AppError("VALIDATION_ERROR", "Hãy dán link Pinterest.");
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new AppError("VALIDATION_ERROR", "Link Pinterest không hợp lệ.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new AppError("VALIDATION_ERROR", "Link Pinterest không hợp lệ.");
  }
  const hostname = url.hostname.toLowerCase();
  if (SHORT_LINK_HOSTS.has(hostname)) {
    const code = url.pathname.split("/").filter(Boolean)[0];
    if (!code) throw new AppError("VALIDATION_ERROR", "Link Pinterest không hợp lệ.");
    return `https://pin.it/${code}`;
  }
  if (!pinterestHost(hostname)) {
    throw new AppError("VALIDATION_ERROR", "Hãy dán link trên pinterest.com hoặc pin.it.");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Hãy dán link board hoặc trang cá nhân Pinterest.");
  }
  if (parts[0] === "pin") {
    throw new AppError("VALIDATION_ERROR", "Hãy dán link board hoặc trang cá nhân Pinterest, không phải link một pin.");
  }
  if (parts[0] === "search" || parts[0] === "ideas") {
    throw new AppError("VALIDATION_ERROR", "Link này chưa phải link board hoặc trang cá nhân Pinterest.");
  }
  return `https://www.pinterest.com/${parts.join("/")}/`;
}

function findProfile(props: PinterestProps | null, username: string): PinterestUser | null {
  const profiles = Object.values(props?.initialReduxState?.users ?? {});
  return profiles.find((value) => value?.username?.toLowerCase() === username.toLowerCase()) ?? null;
}

function imageHash(url: string): string | null {
  const match = url.match(/\/([0-9a-f]{32})\.(?:jpg|jpeg|png|webp)(?:\?|$)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

function bestImageUrl(pin: PinterestPin): string | null {
  const images = pin.images ?? {};
  const direct = images["1200x"]?.url;
  if (direct) return direct;
  for (const size of ["736x", "474x", "236x"] as const) {
    const value = images[size]?.url;
    if (value) return value.replace(/\/\d+x\d*_RS\//, "/1200x/").replace(/\/\d+x\//, "/1200x/");
  }
  return images.orig?.url ?? null;
}

function toImage(pin: PinterestPin, fallbackSourceUrl: string): PinterestImage | null {
  const imageUrl = bestImageUrl(pin);
  if (!imageUrl) return null;
  const key = pin.image_signature?.trim().toLowerCase() || imageHash(imageUrl);
  if (!key) return null;
  const sourcePath = pin.seo_url?.startsWith("/") ? pin.seo_url : null;
  return {
    sourceKey: `pinterest:${key}`,
    imageUrl,
    title: plainText(pin.title || pin.grid_title || pin.seo_alt_text || pin.auto_alt_text, "Pinterest 9:16"),
    sourceUrl: sourcePath ? `https://www.pinterest.com${sourcePath}` : fallbackSourceUrl,
  };
}

function extractProps(html: string): PinterestProps | null {
  const match = html.match(/<script id="__PWS_INITIAL_PROPS__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as PinterestProps;
  } catch {
    return null;
  }
}

function cookiesFrom(headers: Headers): string {
  const withCookies = headers as Headers & { getSetCookie?: () => string[] };
  const values = withCookies.getSetCookie?.() ?? (headers.get("set-cookie") ? [headers.get("set-cookie")!] : []);
  return values
    .map((value) => value.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

async function fetchText(url: string, headers: Record<string, string>): Promise<Response> {
  try {
    return await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "en-US,en;q=0.9", ...headers },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new AppError("UPSTREAM_ERROR", "Không kết nối được Pinterest. Hãy thử lại sau.");
  }
}

async function fetchPinPages(input: {
  resource: "BoardFeedResource" | "UserPinsResource";
  handler: string;
  options: Record<string, unknown>;
  sourcePath: string;
  pageUrl: string;
  cookie: string;
}): Promise<{ pins: PinterestPin[]; truncated: boolean }> {
  const pins: PinterestPin[] = [];
  const seen = new Set<string>();
  const seenBookmarks = new Set<string>();
  let bookmark: string | null = null;
  let truncated = false;

  while (pins.length < PINTEREST_SCAN_LIMIT) {
    const options: Record<string, unknown> = { ...input.options, page_size: PAGE_SIZE };
    if (bookmark) options.bookmarks = [bookmark];

    const endpoint = new URL(`https://www.pinterest.com/resource/${input.resource}/get/`);
    endpoint.searchParams.set("source_url", input.sourcePath);
    endpoint.searchParams.set("data", JSON.stringify({ options, context: {} }));

    let response: Response;
    try {
      response = await fetch(endpoint, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "application/json",
          "Accept-Language": "en-US,en;q=0.9",
          Referer: input.pageUrl,
          Cookie: input.cookie,
          "x-pinterest-pws-handler": input.handler,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new AppError("UPSTREAM_ERROR", "Pinterest không trả về danh sách ảnh. Hãy thử lại sau.");
    }
    if (!response.ok) throw new AppError("UPSTREAM_ERROR", "Pinterest đang chặn yêu cầu lấy ảnh.");

    const json = (await response.json().catch(() => null)) as {
      resource_response?: { data?: PinterestPin[] };
      resource?: { options?: { bookmarks?: string[] } };
    } | null;
    const page = json?.resource_response?.data ?? [];
    if (page.length === 0) break;

    for (const pin of page) {
      const image = toImage(pin, input.pageUrl);
      if (!image || seen.has(image.sourceKey)) continue;
      seen.add(image.sourceKey);
      pins.push(pin);
      if (pins.length >= PINTEREST_SCAN_LIMIT) {
        truncated = true;
        break;
      }
    }

    const next = json?.resource?.options?.bookmarks?.[0];
    if (!next || next === "-end-" || seenBookmarks.has(next)) break;
    seenBookmarks.add(next);
    bookmark = next;
  }

  return { pins, truncated };
}

function fetchBoardPages(boardId: string, boardPath: string, boardUrl: string, cookie: string) {
  return fetchPinPages({
    resource: "BoardFeedResource",
    handler: "www/board/[username]/[boardname].js",
    options: {
      board_id: boardId,
      field_set_key: "react_grid_pin",
      filter_section_pins: false,
      prepend: false,
      redux_normalize_feed: true,
    },
    sourcePath: boardPath,
    pageUrl: boardUrl,
    cookie,
  });
}

function fetchProfilePages(username: string, profilePath: string, profileUrl: string, cookie: string) {
  return fetchPinPages({
    resource: "UserPinsResource",
    handler: "www/[username].js",
    options: {
      add_vase: false,
      field_set_key: "mobile_grid_item",
      gated: true,
      is_own_profile_pins: false,
      username,
    },
    sourcePath: profilePath,
    pageUrl: profileUrl,
    cookie,
  });
}

async function fetchBoardRss(boardPath: string): Promise<PinterestFeedResult | null> {
  const rssUrl = `https://www.pinterest.com${boardPath.replace(/\/$/, "")}.rss`;
  let response: Response;
  try {
    response = await fetch(rssUrl, {
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "en-US,en;q=0.9" },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const xml = await response.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  if (items.length === 0) return null;

  const images: PinterestImage[] = [];
  const seen = new Set<string>();
  for (const [index, item] of items.entries()) {
    const body = item[1] ?? "";
    const title = body.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const link = body.match(/<link>([\s\S]*?)<\/link>/)?.[1]?.trim() ?? "";
    const description = decodeEntities(body.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "");
    const image = description.match(/<img[^>]+src="([^"]+)"/i)?.[1];
    if (!image) continue;
    const normalized = image.replace(/\/236x\//, "/1200x/");
    const key = imageHash(normalized);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    images.push({
      sourceKey: `pinterest:${key}`,
      imageUrl: normalized,
      title: plainText(decodeEntities(title), `Pinterest 9:16 ${index + 1}`),
      sourceUrl: link || "https://www.pinterest.com",
    });
  }
  if (images.length === 0) return null;
  return {
    sourceUrl: `https://www.pinterest.com${boardPath}`,
    title: plainText(decodeEntities(xml.match(/<channel>[\s\S]*?<title>([\s\S]*?)<\/title>/)?.[1] ?? ""), "Pinterest"),
    images,
    truncated: false,
    kind: "board",
  };
}

function fallbackImagesFromHtml(html: string, sourceUrl: string): PinterestImage[] {
  const matches = [
    ...html.matchAll(
      /https:\/\/i\.pinimg\.com\/(?:originals|\d+x)\/([0-9a-f]{2})\/([0-9a-f]{2})\/([0-9a-f]{2})\/([0-9a-f]{32})\.(jpg|jpeg|png|webp)/gi,
    ),
  ];
  const images: PinterestImage[] = [];
  const seen = new Set<string>();
  for (const match of matches) {
    const key = match[4]?.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    images.push({
      sourceKey: `pinterest:${key}`,
      imageUrl: `https://i.pinimg.com/1200x/${match[1]}/${match[2]}/${match[3]}/${key}.${match[5]}`,
      title: `Pinterest 9:16 ${images.length + 1}`,
      sourceUrl,
    });
    if (images.length >= PINTEREST_SCAN_LIMIT) break;
  }
  return images;
}

/** Resolves importable images from a public Pinterest board or profile, capped for safe browser processing. */
export async function resolvePinterestFeed(input: string): Promise<PinterestFeedResult> {
  const normalizedUrl = normalizePinterestUrl(input);
  const pageResponse = await fetchText(normalizedUrl, {
    Accept: "text/html,application/xhtml+xml",
  });
  if (!pageResponse.ok) throw new AppError("UPSTREAM_ERROR", "Không mở được trang Pinterest này.");

  let finalUrl: URL;
  try {
    finalUrl = new URL(pageResponse.url || normalizedUrl);
  } catch {
    throw new AppError("UPSTREAM_ERROR", "Pinterest trả về link không hợp lệ.");
  }
  if (!pinterestHost(finalUrl.hostname.toLowerCase())) {
    throw new AppError("VALIDATION_ERROR", "Link Pinterest chuyển hướng ra ngoài Pinterest.");
  }

  const parts = finalUrl.pathname.split("/").filter(Boolean);
  if (parts[0] === "pin") {
    throw new AppError(
      "VALIDATION_ERROR",
      "Link này dẫn tới một pin. Hãy dán link board hoặc trang cá nhân Pinterest.",
    );
  }
  if (parts.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Link này chưa phải link board hoặc trang cá nhân Pinterest.");
  }

  const sourceUrl = `https://www.pinterest.com/${parts.join("/")}/`;
  const html = await pageResponse.text();
  const props = extractProps(html);
  const cookie = cookiesFrom(pageResponse.headers);

  if (parts.length === 1) {
    const username = parts[0]!;
    const profile = findProfile(props, username);
    const title = plainText(profile?.full_name || profile?.username, `Pinterest @${username}`);
    try {
      const { pins, truncated } = await fetchProfilePages(username, `/${username}/`, sourceUrl, cookie);
      const images = pins
        .map((pin) => toImage(pin, sourceUrl))
        .filter((image): image is PinterestImage => image !== null);
      if (images.length > 0) {
        return { sourceUrl, title, images, truncated, kind: "profile" };
      }
    } catch {
      // Fall through to the public HTML view when Pinterest's resource endpoint is blocked.
    }
    const images = fallbackImagesFromHtml(html, sourceUrl);
    if (images.length === 0) {
      throw new AppError("NOT_FOUND", "Không tìm thấy ảnh nào trên trang Pinterest này.");
    }
    return { sourceUrl, title, images, truncated: false, kind: "profile" };
  }

  const boardPath = `/${parts.join("/")}/`;
  const board = Object.values(props?.initialReduxState?.boards ?? {}).find((value) => Boolean(value?.id));
  const boardId = board?.id ?? html.match(/"board_id":"(\d+)"/)?.[1] ?? null;
  const boardTitle = plainText(board?.name, "Pinterest");
  const sourcePath = board?.url?.startsWith("/") ? board.url : boardPath;

  if (boardId) {
    try {
      const { pins, truncated } = await fetchBoardPages(boardId, sourcePath, sourceUrl, cookie);
      const images = pins
        .map((pin) => toImage(pin, sourceUrl))
        .filter((image): image is PinterestImage => image !== null);
      if (images.length > 0) {
        return { sourceUrl, title: boardTitle, images, truncated, kind: "board" };
      }
    } catch {
      // Fall through to the public RSS/HTML views when Pinterest's resource endpoint is blocked.
    }
  }

  const rss = await fetchBoardRss(sourcePath);
  if (rss) return { ...rss, title: boardTitle === "Pinterest" ? rss.title : boardTitle };

  const images = fallbackImagesFromHtml(html, sourceUrl);
  if (images.length === 0) {
    throw new AppError("NOT_FOUND", "Không tìm thấy ảnh nào trong board Pinterest này.");
  }
  return { sourceUrl, title: boardTitle, images, truncated: false, kind: "board" };
}

/** Only allows public Pinterest image CDN URLs that the import pipeline actually uses. */
export function isAllowedPinterestImageUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "i.pinimg.com") return null;
  if (!/^\/(?:originals|\d+x)\/(?:[0-9a-f]{2}\/){3}[0-9a-f]{32}\.(?:jpg|jpeg|png|webp)$/i.test(url.pathname)) {
    return null;
  }
  return url;
}

export function pinterestImageFallback(url: URL): URL | null {
  if (!url.pathname.startsWith("/1200x/")) return null;
  return new URL(url.toString().replace("/1200x/", "/736x/"));
}
