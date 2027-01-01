/** Shared by the browser and the server (docs/03-conventions.md §9). */
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
/** Cloudflare Free refuses requests above 100 MB, and a dropped connection only costs one part. */
export const UPLOAD_PART_BYTES = 25 * 1024 * 1024;
export const MAX_UPLOAD_PARTS = Math.ceil(MAX_VIDEO_BYTES / UPLOAD_PART_BYTES);
