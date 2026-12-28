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
  /** Video indices (0..N-1). Single-video posts have [0]; multi-video Instagram carousels have [0, 1, ...]. */
  videos: number[];
  /** Small preview per video (same order as `videos`); "" when unavailable. */
  videoThumbs: string[];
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
