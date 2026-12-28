/** Client-safe shapes shared between server and UI. No server imports here. */
export type MediaPlatform = "tiktok" | "instagram";

export const PLATFORM_LABEL: Record<MediaPlatform, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
};

export function detectPlatformFromUrl(url: string): MediaPlatform {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (
      host === "instagram.com" ||
      host.endsWith(".instagram.com") ||
      host === "instagr.am" ||
      host.endsWith(".instagr.am")
    ) {
      return "instagram";
    }
  } catch {
    // Fallback to TikTok for legacy/malformed URLs.
  }
  return "tiktok";
}

export type MediaPreview = {
  platform: MediaPlatform;
  url: string;
  title: string;
  author: string;
  cover: string | null;
  durationSec: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
  images: number[];
  /** Small preview per image (same order as `images`); "" when unavailable. */
  imageThumbs: string[];
};

export type DownloadKindLabel = "video" | "audio" | "image";

export const KIND_LABEL: Record<DownloadKindLabel, string> = {
  video: "Video",
  audio: "Nhạc",
  image: "Ảnh",
};
