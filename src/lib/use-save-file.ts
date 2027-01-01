"use client";
import { useCallback, useState } from "react";
import { toast } from "@/components/ui/toaster";

/** What the file is decides where it can go: only photos and videos fit the phone's photo album. */
export type SaveKind = "video" | "image" | "audio" | "zip" | "file";

const ALBUM_KINDS: ReadonlySet<SaveKind> = new Set(["video", "image"]);
const FAILED = "Tải không thành công, thử lại nhé.";

/** Reads the UTF-8 name first, then the ASCII fallback, from a Content-Disposition header. */
export function fileNameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1];
  if (utf8) {
    try {
      return decodeURIComponent(utf8.trim());
    } catch {
      // Malformed escape: fall through to the plain name.
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header)?.[1];
  return plain?.trim() || fallback;
}

function isTouchDevice(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

function canShareFile(file: File): boolean {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

function savedMessage(kind: SaveKind): string {
  return kind === "video" ? "Đã lưu video vào album" : "Đã lưu ảnh vào album";
}

/** Hands the file to an invisible download link, so the page stays where it is. */
function downloadInPage(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start reading the blob before it is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Opens the phone's share sheet ("Lưu video" / "Lưu hình ảnh"). */
async function shareToAlbum(file: File, kind: SaveKind): Promise<"saved" | "cancelled" | "blocked"> {
  try {
    await navigator.share({ files: [file] });
    toast.success(savedMessage(kind));
    return "saved";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    // iOS only opens the sheet right after a tap; a long download uses that tap up.
    if (error instanceof DOMException && error.name === "NotAllowedError") return "blocked";
    throw error;
  }
}

/**
 * Downloads a file without leaving the page (docs/01-scope.md §13).
 * Phones get the share sheet for photos and videos so they land in the album; everything else
 * downloads through a hidden link. Results are shown as toasts.
 */
export function useSaveFile() {
  const [savingHref, setSavingHref] = useState<string | null>(null);

  const save = useCallback(async (href: string, kind: SaveKind, fallbackName = "tep-tai-ve"): Promise<boolean> => {
    setSavingHref(href);
    try {
      const response = await fetch(href, { credentials: "same-origin" });
      if (!response.ok) {
        // The server explains itself in Vietnamese; the general message covers everything else.
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast.error(body?.error?.message || FAILED);
        return false;
      }
      const blob = await response.blob();
      const name = fileNameFromDisposition(response.headers.get("Content-Disposition"), fallbackName);
      const file = new File([blob], name, { type: blob.type || "application/octet-stream" });

      if (ALBUM_KINDS.has(kind) && isTouchDevice() && canShareFile(file)) {
        const outcome = await shareToAlbum(file, kind);
        if (outcome === "blocked") {
          toast.info(kind === "video" ? "Video đã tải xong" : "Ảnh đã tải xong", {
            duration: 15_000,
            action: {
              label: "Lưu vào album",
              onClick: () => {
                void shareToAlbum(file, kind).catch(() => toast.error(FAILED));
              },
            },
          });
        }
        return outcome !== "cancelled";
      }

      downloadInPage(file);
      toast.success(kind === "zip" ? "Đã tải về máy. Mở trong app Tệp nếu dùng điện thoại." : "Đã tải về máy");
      return true;
    } catch {
      toast.error(FAILED);
      return false;
    } finally {
      setSavingHref(null);
    }
  }, []);

  return { save, savingHref, saving: savingHref !== null };
}
