/** Widths the file route may resize to (docs/04-architecture.md §6). Anything else returns the original. */
export const IMAGE_WIDTHS = [160, 480, 1080] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

const FILE_URL = /^\/api\/files\/[0-9a-f-]{36}$/i;

export function isImageWidth(value: number): value is ImageWidth {
  return (IMAGE_WIDTHS as readonly number[]).includes(value);
}

/** Small copy of an uploaded image: 160 avatars, 480 grid tiles, 1080 full-screen view. */
export function fileImageUrl(fileId: string, width: ImageWidth): string {
  return `/api/files/${fileId}?w=${width}`;
}

/** Same as fileImageUrl for a stored "/api/files/<id>" address; other addresses are returned unchanged. */
export function resizedSrc(src: string, width: ImageWidth): string {
  return FILE_URL.test(src) ? `${src}?w=${width}` : src;
}
