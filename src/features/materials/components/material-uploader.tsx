"use client";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toaster";
import { uploadFile } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { createMaterialsAction } from "../actions";
import { imageDimensions, processImageToJpeg, TARGET_HEIGHT, TARGET_WIDTH, type FitMode } from "../process-image";
import type { MaterialUploadItem } from "../schemas";

type Picked = {
  key: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  mode: FitMode;
  position: number;
  title: string;
};

const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;

function titleFromFile(file: File) {
  return file.name.replace(/\.[^.]+$/, "").slice(0, 160);
}

export function MaterialUploader() {
  const router = useRouter();
  const [items, setItems] = useState<Picked[]>([]);
  const [publishNow, setPublishNow] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const active = urls.current;
    return () => {
      for (const url of active) URL.revokeObjectURL(url);
    };
  }, []);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_FILES - items.length;
    if (room <= 0) {
      toast.error(`Mỗi lần chỉ tải tối đa ${MAX_FILES} ảnh.`);
      return;
    }
    const picked = Array.from(files).slice(0, room);
    const next: Picked[] = [];
    for (const file of picked) {
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name}: chỉ nhận ảnh JPG, PNG hoặc WEBP.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name}: ảnh vượt quá 10 MB.`);
        continue;
      }
      try {
        const size = await imageDimensions(file);
        const previewUrl = URL.createObjectURL(file);
        urls.current.add(previewUrl);
        next.push({
          key: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
          file,
          previewUrl,
          width: size.width,
          height: size.height,
          mode: "fit",
          position: 50,
          title: titleFromFile(file),
        });
      } catch {
        toast.error(`${file.name}: không đọc được ảnh.`);
      }
    }
    if (next.length > 0) setItems((prev) => [...prev, ...next]);
  }

  function update(key: string, patch: Partial<Picked>) {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  function remove(key: string) {
    setItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        urls.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.key !== key);
    });
  }

  async function submit() {
    if (items.length === 0) return;
    if (items.some((item) => !item.title.trim())) {
      toast.error("Hãy đặt tên cho tất cả ảnh.");
      return;
    }
    setBusy("Đang chuẩn bị...");
    const payload: MaterialUploadItem[] = [];
    try {
      for (const [index, item] of items.entries()) {
        setBusy(`Đang xử lý ảnh ${index + 1}/${items.length}...`);
        const original = await uploadFile(item.file, "image");
        let processedFileId = original.id;
        if (item.mode === "crop") {
          const blob = await processImageToJpeg(item.file, item.mode, item.position);
          const processed = new File([blob], `${titleFromFile(item.file)}-916.jpg`, { type: "image/jpeg" });
          processedFileId = (await uploadFile(processed, "image")).id;
        }
        payload.push({
          title: item.title.trim(),
          description: "",
          originalFileId: original.id,
          processedFileId,
          fitMode: item.mode,
          cropPosition: item.position,
          originalWidth: item.width,
          originalHeight: item.height,
          processedWidth: item.mode === "crop" ? TARGET_WIDTH : item.width,
          processedHeight: item.mode === "crop" ? TARGET_HEIGHT : item.height,
        });
      }
      setBusy("Đang lưu...");
      const result = await createMaterialsAction({ items: payload, publishNow });
      if (!result.ok) throw new Error(result.error.message);
      toast.success(
        publishNow ? `Đã đăng ${result.data.count} ảnh tư liệu.` : `Đã lưu ${result.data.count} ảnh vào nháp.`,
      );
      router.push("/admin/materials");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tải ảnh thất bại. Hãy thử lại.");
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Chọn ảnh nguồn</h2>
        <p className="text-sm text-body">
          Ảnh Crop được xuất thành JPEG 1080×{TARGET_HEIGHT}; ảnh Fit giữ nguyên tỉ lệ gốc, không thêm viền đen. Chọn
          cách xử lý cho từng ảnh bên dưới.
        </p>
        <Button asChild variant="secondary" loading={busy === "pick"}>
          <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
            <ImagePlus aria-hidden />
            Chọn ảnh ({items.length}/{MAX_FILES})
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(event) => {
                void addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
        </Button>
      </Card>

      {items.length === 0 ? (
        <Card>
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted">
            <Upload className="size-4" aria-hidden /> Chưa chọn ảnh nào.
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item, index) => (
            <li key={item.key}>
              <Card className="flex gap-3">
                <div
                  className={cn(
                    "w-24 shrink-0 self-start overflow-hidden rounded-md border border-line bg-surface",
                    item.mode === "crop" && "aspect-[9/16]",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
                  <img
                    src={item.previewUrl}
                    alt=""
                    className={cn("w-full", item.mode === "crop" ? "size-full object-cover" : "block h-auto")}
                    style={item.mode === "crop" ? { objectPosition: `50% ${item.position}%` } : undefined}
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-caption text-muted">
                      Ảnh {index + 1} · {item.width}×{item.height}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Xóa ảnh ${index + 1}`}
                      onClick={() => remove(item.key)}
                    >
                      <Trash2 className="text-danger-ink" aria-hidden />
                    </Button>
                  </div>
                  <div>
                    <Label htmlFor={`title-${item.key}`}>Tên ảnh</Label>
                    <Input
                      id={`title-${item.key}`}
                      value={item.title}
                      onChange={(event) => update(item.key, { title: event.target.value })}
                    />
                  </div>
                  <SegmentedControl
                    label={`Cách xử lý ảnh ${index + 1}`}
                    value={item.mode}
                    onChange={(mode) => update(item.key, { mode })}
                    options={[
                      { value: "crop", label: "Crop" },
                      { value: "fit", label: "Fit" },
                    ]}
                  />
                  {item.mode === "crop" ? (
                    <div>
                      <label htmlFor={`position-${item.key}`} className="text-caption font-medium text-body">
                        Vị trí cắt dọc: {item.position}%
                      </label>
                      <input
                        id={`position-${item.key}`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={item.position}
                        onChange={(event) => update(item.key, { position: Number(event.target.value) })}
                        className="mt-1 h-2 w-full cursor-pointer accent-brand-ink"
                      />
                    </div>
                  ) : (
                    <p className="text-caption text-muted">Ảnh giữ nguyên tỉ lệ gốc, không thêm viền.</p>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 text-sm font-medium text-ink">
        <input
          type="checkbox"
          className="size-5 accent-brand-ink"
          checked={publishNow}
          onChange={(event) => setPublishNow(event.target.checked)}
        />
        Đăng công khai ngay sau khi tải lên
      </label>

      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={items.length === 0}
        loading={busy !== null}
        onClick={submit}
      >
        {busy ?? `Tải lên ${items.length || ""} ảnh`}
      </Button>
    </div>
  );
}
