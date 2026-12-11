"use client";
import { useQueryClient } from "@tanstack/react-query";
import { Images, RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { uploadFile } from "@/lib/upload";
import { createMaterialsAction, resolvePinterestImportAction, setPinterestBoardUrlAction } from "../actions";
import { imageDimensions, processImageToJpeg, type FitMode } from "../process-image";
import type { MaterialUploadItem } from "../schemas";

type Summary = { added: number; skipped: number; failed: number; remaining: number };

export function PinterestImportSheet({ configuredUrl }: { configuredUrl: string }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [boardUrl, setBoardUrl] = useState(configuredUrl);
  const [mode, setMode] = useState<FitMode>("crop");
  const [publishNow, setPublishNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summary, setSummary] = useState<Summary | null>(null);
  const cancelRef = useRef(false);

  async function start() {
    if (!boardUrl.trim()) {
      toast.error("Hãy dán link Pinterest trước.");
      return;
    }
    cancelRef.current = false;
    setBusy(true);
    setSummary(null);
    setProgress({ done: 0, total: 0 });
    setPhase("Đang lưu link Pinterest...");

    const saved = await setPinterestBoardUrlAction({ value: boardUrl });
    if (!saved.ok) {
      toast.error(saved.error.message);
      setBusy(false);
      return;
    }
    setBoardUrl(saved.data.value);

    setPhase("Đang lấy danh sách ảnh từ Pinterest...");
    const resolved = await resolvePinterestImportAction({});
    if (!resolved.ok) {
      toast.error(resolved.error.message);
      setBusy(false);
      return;
    }

    const { images, skipped: alreadyImported, remaining, truncated } = resolved.data;
    if (images.length === 0) {
      setSummary({ added: 0, skipped: alreadyImported, failed: 0, remaining });
      toast.info(alreadyImported > 0 ? "Tất cả ảnh trong board đã có trong kho." : "Board chưa có ảnh nào.");
      setBusy(false);
      setPhase("");
      return;
    }

    let added = 0;
    let skipped = alreadyImported;
    let failed = 0;
    let payload: MaterialUploadItem[] = [];

    async function flush() {
      if (payload.length === 0) return;
      setPhase("Đang lưu ảnh vào kho...");
      const batch = payload;
      payload = [];
      const result = await createMaterialsAction({ items: batch, publishNow });
      if (!result.ok) throw new Error(result.error.message);
      added += result.data.count;
      skipped += result.data.skipped;
    }

    try {
      for (const [index, image] of images.entries()) {
        if (cancelRef.current) break;
        setPhase(`Đang xử lý ${index + 1}/${images.length}: ${image.title}`);
        try {
          const response = await fetch(`/api/pinterest/image?url=${encodeURIComponent(image.imageUrl)}`);
          if (!response.ok) throw new Error(`Pinterest trả lỗi ${response.status}.`);
          const blob = await response.blob();
          if (!blob.type.startsWith("image/")) throw new Error("Pinterest trả về tệp không phải ảnh.");
          const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
          const key = image.sourceKey.replace(/[^a-z0-9]+/gi, "-").slice(-40);
          const originalFile = new File([blob], `pinterest-${key}.${ext}`, { type: blob.type });
          const dimensions = await imageDimensions(originalFile);
          const processedBlob = await processImageToJpeg(originalFile, mode, 50);
          const processedFile = new File([processedBlob], `pinterest-${key}-916.jpg`, { type: "image/jpeg" });
          const [original, processed] = await Promise.all([
            uploadFile(originalFile, "image"),
            uploadFile(processedFile, "image"),
          ]);
          payload.push({
            title: image.title,
            description: `Nguồn: ${image.sourceUrl}`.slice(0, 1000),
            originalFileId: original.id,
            processedFileId: processed.id,
            fitMode: mode,
            cropPosition: 50,
            originalWidth: dimensions.width,
            originalHeight: dimensions.height,
            sourceKey: image.sourceKey,
          });
        } catch {
          failed += 1;
        }
        if (payload.length >= 10) await flush();
        setProgress({ done: index + 1, total: images.length });
      }
      await flush();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Đồng bộ Pinterest thất bại.");
      setBusy(false);
      setPhase("");
      setProgress({ done: 0, total: 0 });
      return;
    }

    const next: Summary = { added, skipped, failed, remaining };
    setSummary(next);
    setProgress({ done: 0, total: 0 });
    setBusy(false);
    setPhase("");
    if (added > 0) {
      await queryClient.invalidateQueries({ queryKey: ["materials-admin"] });
      toast.success(`Đã thêm ${added} ảnh từ Pinterest.`);
    } else if (failed > 0) {
      toast.error(`Không thêm được ảnh nào. ${failed} ảnh bị lỗi.`);
    } else {
      toast.info("Không có ảnh mới để thêm.");
    }
    if (truncated) {
      toast.info("Nguồn Pinterest có hơn 1.000 ảnh; hệ thống chỉ quét 1.000 ảnh gần nhất.");
    }
  }

  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!busy) setOpen(next);
      }}
      trigger={
        <Button variant="secondary">
          <Images aria-hidden />
          Đồng bộ Pinterest
        </Button>
      }
      title="Đồng bộ ảnh Pinterest"
      description="Dán link board hoặc trang cá nhân một lần, hệ thống tự lấy ảnh, chuẩn hoá 9:16 và bỏ qua ảnh đã có."
    >
      <div className="flex flex-col gap-4">
        <div>
          <Label htmlFor="pinterest-import-url">Link Pinterest</Label>
          <Input
            id="pinterest-import-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            placeholder="https://pin.it/... hoặc https://www.pinterest.com/username/board/"
            value={boardUrl}
            disabled={busy}
            onChange={(event) => setBoardUrl(event.target.value)}
          />
          <p className="mt-1.5 text-caption text-muted">
            Nhận link board, trang cá nhân công khai hoặc link rút gọn pin.it. Ảnh gốc và ảnh 9:16 đều được lưu vào kho.
          </p>
        </div>

        <div>
          <p className="mb-1.5 text-caption font-medium text-body">Cách xử lý ảnh</p>
          <SegmentedControl
            label="Cách xử lý ảnh Pinterest"
            value={mode}
            onChange={setMode}
            options={[
              { value: "crop", label: "Crop — phủ đầy" },
              { value: "fit", label: "Fit — giữ trọn" },
            ]}
          />
        </div>

        <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            className="size-5 accent-brand-ink"
            checked={publishNow}
            disabled={busy}
            onChange={(event) => setPublishNow(event.target.checked)}
          />
          Đăng công khai ngay sau khi lấy
        </label>

        {busy || progress.total > 0 ? (
          <Card className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-caption">
              <span className="truncate font-medium text-body">{phase || "Đang xử lý..."}</span>
              <span className="shrink-0 text-muted">
                {progress.done}/{progress.total}
              </span>
            </div>
            <Progress value={percent} label="Tiến độ đồng bộ Pinterest" />
          </Card>
        ) : null}

        {summary ? (
          <Card className="flex flex-col gap-1 text-sm">
            <p className="font-semibold text-ink">Đã thêm {summary.added} ảnh</p>
            <p className="text-body">
              Bỏ qua {summary.skipped} ảnh đã có
              {summary.failed > 0 ? ` · ${summary.failed} ảnh lỗi` : ""}
              {summary.remaining > 0 ? ` · còn ${summary.remaining} ảnh mới` : ""}
            </p>
            {summary.remaining > 0 ? (
              <p className="text-caption text-muted">Bấm “Đồng bộ lại” để lấy tiếp nhóm ảnh còn lại.</p>
            ) : null}
          </Card>
        ) : null}

        <div className="flex gap-2">
          {busy ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                cancelRef.current = true;
                setPhase("Đang dừng...");
              }}
            >
              Dừng
            </Button>
          ) : null}
          <Button type="button" className="flex-1" loading={busy} onClick={start}>
            {!busy ? <RefreshCw aria-hidden /> : null}
            {busy ? "Đang đồng bộ..." : summary ? "Đồng bộ lại" : "Bắt đầu lấy ảnh"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
