/** Reading CapCut template links. Pure functions: shared by the paste box and the server. */

export type CapcutLink = { kind: "template"; id: string } | { kind: "short"; url: string };

const TEMPLATE_ID = /^\d{10,25}$/;
const TEMPLATE_PATH = /\/template-detail\/(?:[^/]+\/)?(\d{10,25})\/?$/;
const SHORT_PATH = /^\/(?:tv2|t)\/[A-Za-z0-9_-]{4,40}\/?$/;
const LINK_IN_TEXT = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)*capcut\.com\/[^\s<>"'`]+/gi;

/** Only https on capcut.com, default port, no credentials. Checked again on every redirect hop. */
export function isCapcutUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    (host === "capcut.com" || host.endsWith(".capcut.com"))
  );
}

export function templateIdFromUrl(url: URL): string | null {
  const match = url.pathname.match(TEMPLATE_PATH);
  if (match) return match[1];
  const param = url.searchParams.get("template_id");
  return param && TEMPLATE_ID.test(param) ? param : null;
}

export function parseCapcutLink(input: string): CapcutLink | null {
  const withScheme = input
    .trim()
    .replace(/^http:\/\//i, "https://")
    .replace(/^(?!https:\/\/)/i, "https://");
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (!isCapcutUrl(url)) return null;
  const id = templateIdFromUrl(url);
  if (id) return { kind: "template", id };
  return SHORT_PATH.test(url.pathname) ? { kind: "short", url: `${url.origin}${url.pathname}` } : null;
}

/** Finds CapCut links inside pasted text such as "I found this amazing template... https://…/ TITLE". */
export function extractCapcutLinks(text: string): string[] {
  const found = (text.match(LINK_IN_TEXT) ?? []).map((link) => link.replace(/[).,;!?\]]+$/, ""));
  const byKey = new Map<string, string>();
  for (const link of found) {
    const parsed = parseCapcutLink(link);
    const key = parsed ? (parsed.kind === "template" ? parsed.id : parsed.url.replace(/\/$/, "")) : link;
    if (!byKey.has(key)) byKey.set(key, link);
  }
  return [...byKey.values()];
}

export const TEAM_TAG = "#vqpteam";
const TEAM_TAG_PATTERN = /#vqpteam(?![\p{L}\p{N}_])/iu;

/** Whole hashtag, any letter case: "#VQPteam" counts, "#vqpteam2" does not. */
export function hasTeamTag(...texts: string[]): boolean {
  return texts.some((text) => TEAM_TAG_PATTERN.test(text.normalize("NFKC")));
}

/** CapCut preview videos are served from capcutvod.com (signed, short-lived). Only https, no credentials. */
export function isCapcutVideoUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    (host === "capcutvod.com" || host.endsWith(".capcutvod.com") || host.endsWith(".capcut.com"))
  );
}

export function templateUrl(templateId: string): string {
  return `https://www.capcut.com/template-detail/${templateId}`;
}
