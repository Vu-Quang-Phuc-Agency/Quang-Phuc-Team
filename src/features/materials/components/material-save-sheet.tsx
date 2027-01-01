"use client";
import { Download } from "lucide-react";
import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useSaveFile } from "@/lib/use-save-file";
import { FavoriteButton } from "./favorite-button";

const LONG_PRESS_MS = 500;
/** A resting finger still moves a little: only a real drag cancels the press. */
const MOVE_TOLERANCE_PX = 10;

/**
 * Touch long-press on a photo opens a sheet with "Lưu ảnh" and "Yêu thích".
 * Mouse input is ignored, so desktop keeps its own buttons. The click that ends a long press is
 * swallowed so the card link does not navigate.
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);
  const start = useRef({ x: 0, y: 0 });

  function clear() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  return {
    handlers: {
      onPointerDown(event: ReactPointerEvent) {
        if (event.pointerType !== "touch") return;
        fired.current = false;
        start.current = { x: event.clientX, y: event.clientY };
        clear();
        timer.current = setTimeout(() => {
          fired.current = true;
          onLongPress();
        }, LONG_PRESS_MS);
      },
      onPointerUp: clear,
      onPointerLeave: clear,
      onPointerCancel: clear,
      onPointerMove(event: ReactPointerEvent) {
        const distance = Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y);
        if (distance > MOVE_TOLERANCE_PX) clear();
      },
      onContextMenu(event: React.MouseEvent) {
        // Android fires contextmenu on long press; ours replaces it.
        if (fired.current) event.preventDefault();
      },
      onClickCapture(event: React.MouseEvent) {
        if (fired.current) {
          event.preventDefault();
          event.stopPropagation();
          fired.current = false;
        }
      },
    },
  };
}

export type SaveTarget = { id: string; fileId: string; favorite: boolean };

export function MaterialSaveSheet({ target, onClose }: { target: SaveTarget | null; onClose: () => void }) {
  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()} title="Ảnh tư liệu">
      {target ? <SaveActions target={target} /> : null}
    </Sheet>
  );
}

function SaveActions({ target }: { target: SaveTarget }) {
  const { save, saving } = useSaveFile();
  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        size="lg"
        className="w-full"
        loading={saving}
        onClick={() => void save(`/api/files/${target.fileId}?download=1`, "image", "anh.jpg")}
      >
        {saving ? null : <Download aria-hidden />}
        Lưu ảnh
      </Button>
      <FavoriteButton materialId={target.id} favorite={target.favorite} size="sm" className="w-full" />
      <p className="text-caption text-muted">
        Nếu trình duyệt không lưu trực tiếp, hãy nhấn giữ ảnh rồi chọn “Lưu ảnh” hoặc “Lưu vào Ảnh”.
      </p>
    </div>
  );
}
