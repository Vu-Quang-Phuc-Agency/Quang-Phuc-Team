import { isAllowedPinterestImageUrl, pinterestImageFallback } from "@/features/materials/pinterest";
import { isAccountActive } from "@/lib/account";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function jsonError(code: keyof typeof ERROR_CODES, message?: string) {
  return Response.json(
    { ok: false, error: { code, message: message ?? ERROR_CODES[code].message } },
    { status: ERROR_CODES[code].status, headers: { "Cache-Control": "no-store" } },
  );
}

async function fetchAllowed(url: URL): Promise<Response> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isAllowedPinterestImageUrl(current.toString())) {
      throw new AppError("UPSTREAM_ERROR", "Ảnh Pinterest không hợp lệ.");
    }
    let response: Response;
    try {
      response = await fetch(current, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; QPTeam/1.0)",
          Referer: "https://www.pinterest.com/",
          Accept: "image/webp,image/png,image/jpeg,image/*",
        },
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new AppError("UPSTREAM_ERROR", "Không tải được ảnh Pinterest.");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new AppError("UPSTREAM_ERROR");
      current = new URL(location, current);
      continue;
    }
    return response;
  }
  throw new AppError("UPSTREAM_ERROR", "Ảnh Pinterest chuyển hướng quá nhiều lần.");
}

function fallbackUrl(url: URL): URL[] {
  const candidates: URL[] = [];
  const smaller = pinterestImageFallback(url);
  if (smaller) candidates.push(smaller);
  const original = new URL(url);
  original.pathname = original.pathname.replace(/^\/(?:1200x|736x|474x|236x)\//, "/originals/");
  if (original.pathname !== url.pathname) candidates.push(original);
  return candidates;
}

/** Proxies a Pinterest CDN image so the browser can draw it to a canvas without CORS taint. */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return jsonError("UNAUTHENTICATED");
  if (!isAccountActive(session.user)) return jsonError("FORBIDDEN");
  if (!can(session.user, "material:write")) return jsonError("FORBIDDEN");

  const input = new URL(request.url).searchParams.get("url") ?? "";
  const url = isAllowedPinterestImageUrl(input);
  if (!url) return jsonError("VALIDATION_ERROR", "Link ảnh Pinterest không hợp lệ.");

  for (const candidate of [url, ...fallbackUrl(url)]) {
    try {
      const response = await fetchAllowed(candidate);
      if (!response.ok) continue;
      const contentType = (response.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
      if (!ALLOWED_TYPES.has(contentType)) continue;
      const declared = Number(response.headers.get("content-length") ?? "");
      if (Number.isFinite(declared) && declared > MAX_BYTES) {
        return jsonError("VALIDATION_ERROR", "Ảnh Pinterest quá lớn.");
      }
      const data = await response.arrayBuffer();
      if (data.byteLength > MAX_BYTES) return jsonError("VALIDATION_ERROR", "Ảnh Pinterest quá lớn.");
      return new Response(data, {
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(data.byteLength),
          "Cache-Control": "private, max-age=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      continue;
    }
  }

  return jsonError("UPSTREAM_ERROR", "Không tải được ảnh từ Pinterest.");
}
