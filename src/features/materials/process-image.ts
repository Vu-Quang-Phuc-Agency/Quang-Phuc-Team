export const TARGET_WIDTH = 1080;
export const TARGET_HEIGHT = 1920;

export type FitMode = "crop" | "fit";

export type DrawRect = { x: number; y: number; width: number; height: number };

/**
 * Geometry for drawing a source image into the 9:16 target without stretching.
 * `position` (0–100) only moves the crop window vertically; 50 keeps it centered.
 */
export function computeDrawRect(
  sourceWidth: number,
  sourceHeight: number,
  mode: FitMode,
  position: number,
  targetWidth = TARGET_WIDTH,
  targetHeight = TARGET_HEIGHT,
): DrawRect {
  if (sourceWidth <= 0 || sourceHeight <= 0) return { x: 0, y: 0, width: targetWidth, height: targetHeight };
  const scale =
    mode === "crop"
      ? Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight)
      : Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  const x = (targetWidth - width) / 2;
  const y =
    mode === "crop"
      ? (targetHeight - height) * (Math.min(100, Math.max(0, position)) / 100)
      : (targetHeight - height) / 2;
  return { x, y, width, height };
}

/** Browser-only: renders the selected image into a 1080×1920 JPEG. */
export async function processImageToJpeg(file: File, mode: FitMode, position: number): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Không đọc được ảnh này. Hãy thử ảnh JPG, PNG hoặc WEBP khác.");
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = TARGET_WIDTH;
    canvas.height = TARGET_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh.");
    context.fillStyle = "#0B0B0F"; // night token; keeps Fit images on a dark frame.
    context.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    const rect = computeDrawRect(bitmap.width, bitmap.height, mode, position);
    context.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("Không tạo được ảnh 9:16. Hãy thử lại.");
    return blob;
  } finally {
    bitmap.close();
  }
}

export async function imageDimensions(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
