/** YouTube videos can be embedded; TikTok is linked because its embed needs an id we do not store. */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return u.pathname.slice(1) || null;
    if (host === "youtube.com" || host === "m.youtube.com") return u.searchParams.get("v");
    return null;
  } catch {
    return null;
  }
}

export function isAllowedEmbedUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "youtu.be" || host.endsWith("youtube.com") || host.endsWith("tiktok.com");
  } catch {
    return false;
  }
}
