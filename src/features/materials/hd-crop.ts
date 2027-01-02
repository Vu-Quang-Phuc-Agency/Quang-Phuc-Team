import { TARGET_HEIGHT, TARGET_WIDTH } from "./process-image";

/** Largest download: 4K portrait. Bigger originals are scaled down to this. */
export const HD_MAX_WIDTH = 2160;
export const HD_MAX_HEIGHT = 3840;

export type CropBox = { left: number; top: number; width: number; height: number };

/**
 * The 9:16 window of an original picture, matching the browser crop made on upload
 * (`computeDrawRect` in crop mode): centered across, moved down by `position` (0–100).
 * Null when the window would be smaller than the 1080×1920 copy.
 */
export function originalCropBox(width: number, height: number, position: number): CropBox | null {
  if (width <= 0 || height <= 0) return null;
  const ratio = TARGET_WIDTH / TARGET_HEIGHT;
  const wide = width / height > ratio;
  const cropWidth = wide ? Math.max(1, Math.round(height * ratio)) : width;
  const cropHeight = wide ? height : Math.max(1, Math.round(width / ratio));
  if (cropWidth < TARGET_WIDTH) return null;
  const share = Math.min(100, Math.max(0, position)) / 100;
  return {
    left: Math.round((width - cropWidth) / 2),
    top: Math.round((height - cropHeight) * share),
    width: Math.min(cropWidth, width),
    height: Math.min(cropHeight, height),
  };
}
