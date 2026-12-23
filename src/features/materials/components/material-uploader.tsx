"use client";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { uploadFile } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { createMaterialsAction } from "../actions";
import { imageDimensions, processImageToJpeg, TARGET_HEIGHT, TARGET_WIDTH } from "../process-image";
import type { MaterialCategory, MaterialUploadItem } from "../schemas";
import { CategoryPicker } from "./category-picker";

type Picked = {
  key: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  position: number;
  title: string;
  category: MaterialCategory;
};

const MAX_BYTES = 30 * 1024 * 1024;
const SUBMIT_BATCH = 10;

function titleFromFile(file: File) {
  return file.name.replace(/\.[^.]+$/, "").slice(0, 160);
}

export function MaterialUploader() {
  const router = useRouter();
  const [items, setItems] = useState<Picked[]>([]);
  const [publishNow, setPublishNow] = useState(true);
  const [batchCategory, setBatchCategory] = useState<MaterialCategory | null>(null);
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
    const picked = Array.from(files);
    const next: Picked[] = [];
    for (const file of picked) {
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name}: chỉ nhận ảnh JPG, PNG hoặc WEBP.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name}: ảnh vượt quá 30 MB.`);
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
          position: 50,
          title: titleFromFile(file),
          category: batchCategory ?? "person",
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

  function applyBatchCategory(category: MaterialCategory) {
    setBatchCategory(category);
    setItems((prev) => prev.map((item) => ({ ...item, category })));
  }

  async function submit() {
    if (items.length === 0) return;
    if (batchCategory === null) {
      toast.error("Hãy chọn loại ảnh (Ảnh người hoặc Ảnh cảnh) trước khi tải lên.");
      return;
    }
    if (items.some((item) => !item.title.trim())) {
      toast.error("Hãy đặt tên cho tất cả ảnh.");
      return;
    }
    setBusy("Đang chuẩn bị...");
    let saved = 0;
    try {
      for (let start = 0; start < items.length; start += SUBMIT_BATCH) {
        const batch = items.slice(start, start + SUBMIT_BATCH);
        const payload: MaterialUploadItem[] = [];
        for (const [offset, item] of batch.entries()) {
          const index = start + offset;
          setBusy(`Đang xử lý ảnh ${index + 1}/${items.length}...`);
          const original = await uploadFile(item.file, "image");
          const blob = await processImageToJpeg(item.file, "crop", item.position);
          const processed = new File([blob], "tu-lieu-9x16.jpg", { type: "image/jpeg" });
          const processedFileId = (await uploadFile(processed, "image")).id;
          payload.push({
            title: item.title.trim(),
            description: "",
            category: item.category,
            originalFileId: original.id,
            processedFileId,
            fitMode: "crop",
            cropPosition: item.position,
            originalWidth: item.width,
            originalHeight: item.height,
            processedWidth: TARGET_WIDTH,
            processedHeight: TARGET_HEIGHT,
          });
        }
        setBusy(`Đang lưu ${Math.min(start + SUBMIT_BATCH, items.length)}/${items.length}...`);
        const result = await createMaterialsAction({ items: payload, publishNow });
        if (!result.ok) throw new Error(result.error.message);
        saved += result.data.count;
      }
      toast.success(publishNow ? `Đã đăng ${saved} ảnh tư liệu.` : `Đã lưu ${saved} ảnh vào nháp.`);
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
          Mọi ảnh được tự cắt phủ đầy khung 9:16 (1080×{TARGET_HEIGHT}). Chỉnh vị trí cắt dọc cho từng ảnh nếu cần.
        </p>
        <Button asChild variant="secondary" loading={busy === "pick"}>
          <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
            <ImagePlus aria-hidden />
            Chọn ảnh ({items.length} đã chọn)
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

      <Card className="flex flex-col gap-2">
        <h2 className="text-h3 font-semibold text-ink">Loại ảnh</h2>
        <p className="text-sm text-body">Chọn cho cả lô. Ảnh nào khác loại thì đổi riêng ở từng ảnh bên dưới.</p>
        {batchCategory === null ? (
          <p className="text-caption font-medium text-warning-ink">Bắt buộc chọn trước khi tải lên.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={batchCategory === "person" ? "primary" : "secondary"}
            aria-pressed={batchCategory === "person"}
            onClick={() => applyBatchCategory("person")}
          >
            Ảnh người
          </Button>
          <Button
            type="button"
            variant={batchCategory === "scenery" ? "primary" : "secondary"}
            aria-pressed={batchCategory === "scenery"}
            onClick={() => applyBatchCategory("scenery")}
          >
            Ảnh cảnh
          </Button>
        </div>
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
                    "aspect-[9/16]",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
                  <img
                    src={item.previewUrl}
                    alt=""
                    className="size-full object-cover"
                    style={{ objectPosition: `50% ${item.position}%` }}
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
                  {batchCategory !== null ? (
                    <CategoryPicker
                      label={`Loại ảnh ${index + 1}`}
                      value={item.category}
                      onChange={(category) => update(item.key, { category })}
                    />
                  ) : null}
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
