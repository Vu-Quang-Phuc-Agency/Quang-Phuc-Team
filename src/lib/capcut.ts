import "server-only";
import { AppError } from "@/lib/errors";
import { isCapcutUrl, templateIdFromUrl, templateUrl, type CapcutLink } from "./capcut-links";
import { parseTemplatePage, type CapcutTemplatePage } from "./capcut-page";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; TeamTemplateSync/1.0)",
  "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
};
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 4;
const MAX_CONCURRENT = 3;

// Shared by the whole process so several people refreshing at once stay gentle on CapCut.
let active = 0;
const waiting: (() => void)[] = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((resolve) => waiting.push(resolve));
  else active += 1;
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active -= 1;
  }
}

function request(url: URL) {
  return fetch(url, {
    headers: HEADERS,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

function redirectTarget(response: Response, from: URL): URL | null {
  if (response.status < 300 || response.status >= 400) return null;
  const location = response.headers.get("location");
  if (!location) return null;
  const target = new URL(location, from);
  if (!isCapcutUrl(target)) throw new AppError("UPSTREAM_ERROR", "Link chuyển sang trang không phải CapCut.");
  return target;
}

/** Turns a pasted link into a template id. Returns null when the short link leads nowhere. */
export async function resolveTemplateId(link: CapcutLink): Promise<string | null> {
  if (link.kind === "template") return link.id;
  return withSlot(async () => {
    let url = new URL(link.url);
    for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
      const response = await request(url);
      await response.body?.cancel();
      if (response.status === 429 || response.status >= 500) throw new AppError("UPSTREAM_ERROR");
      const target = redirectTarget(response, url);
      if (!target) return null;
      const id = templateIdFromUrl(target);
      if (id) return id;
      url = target;
    }
    return null;
  });
}

/** Reads one public template page. Null means CapCut answered 404: the template is gone. */
export async function fetchTemplate(templateId: string): Promise<CapcutTemplatePage | null> {
  return withSlot(async () => {
    let url = new URL(templateUrl(templateId));
    for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
      const response = await request(url);
      const target = redirectTarget(response, url);
      if (target) {
        await response.body?.cancel();
        url = target;
        continue;
      }
      if (response.status === 404) {
        await response.body?.cancel();
        return null;
      }
      if (!response.ok) throw new AppError("UPSTREAM_ERROR", `CapCut trả về lỗi ${response.status}.`);
      const page = parseTemplatePage(await response.text(), templateId);
      if (!page) throw new AppError("UPSTREAM_ERROR", "Không đọc được số liệu trên trang mẫu.");
      return page;
    }
    throw new AppError("UPSTREAM_ERROR", "Link mẫu chuyển hướng quá nhiều lần.");
  });
}
