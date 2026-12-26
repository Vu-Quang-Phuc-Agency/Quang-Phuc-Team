"use client";
import { useQueryClient } from "@tanstack/react-query";
import { Images, RefreshCw, Settings } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { uploadFile } from "@/lib/upload";
import { createMaterialsAction, resolvePinterestImportAction } from "../actions";
import { imageDimensions, processImageToJpeg, TARGET_HEIGHT, TARGET_WIDTH } from "../process-image";
import type { MaterialUploadItem } from "../schemas";
import { CategoryPicker } from "./category-picker";

type Summary = { added: number; skipped: number; failed: number; remaining: number; sourceErrors: number };

export function PinterestImportSheet({ sources }: { sources: string[] }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [publishNow, setPublishNow] = useState(true);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summary, setSummary] = useState<Summary | null>(null);
  const cancelRef = useRef(false);

  async function start() {
    if (sources.length === 0) {
      toast.error("Chưa cấu hình nguồn Pinterest. Hãy thêm nguồn trong Cài đặt.");
      return;
    }
    cancelRef.current = false;
    setBusy(true);
    setSummary(null);
    setProgress({ done: 0, total: 0 });
    setPhase(`Đang lấy ảnh từ ${sources.length} nguồn Pinterest...`);

    const resolved = await resolvePinterestImportAction({});
    if (!resolved.ok) {
      toast.error(resolved.error.message);
      setBusy(false);
      setPhase("");
      return;
    }

    const { images, skipped: alreadyImported, remaining, truncated, failedSources } = resolved.data;
    if (failedSources.length > 0) {
      toast.error(
        `${failedSources.length}/${resolved.data.sourceCount} nguồn Pinterest bị lỗi. Hệ thống vẫn tiếp tục với các nguồn còn lại.`,
      );
    }
    if (images.length === 0) {
      setSummary({ added: 0, skipped: alreadyImported, failed: 0, remaining, sourceErrors: failedSources.length });
      toast.info(alreadyImported > 0 ? "Tất cả ảnh từ các nguồn đã có trong kho." : "Các nguồn chưa có ảnh mới.");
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
          const uploaded = await uploadFile(originalFile, "image");
          const cropped = await processImageToJpeg(originalFile, "crop", 50);
          const processed = await uploadFile(new File([cropped], "tu-lieu-9x16.jpg", { type: "image/jpeg" }), "image");
          payload.push({
            title: image.title,
            description: `Nguồn: ${image.sourceUrl}`.slice(0, 1000),
            categoryId,
            originalFileId: uploaded.id,
            processedFileId: processed.id,
            fitMode: "crop",
            cropPosition: 50,
            originalWidth: dimensions.width,
            originalHeight: dimensions.height,
            processedWidth: TARGET_WIDTH,
            processedHeight: TARGET_HEIGHT,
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

    const next: Summary = { added, skipped, failed, remaining, sourceErrors: failedSources.length };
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
      toast.info("Có nguồn Pinterest hơn 1.000 ảnh; hệ thống chỉ quét 1.000 ảnh gần nhất mỗi nguồn.");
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
      description="Lấy ảnh từ tất cả nguồn Pinterest đã cấu hình, giữ nguyên tỉ lệ gốc và bỏ qua ảnh đã có."
    >
      <div className="flex flex-col gap-4">
        {sources.length === 0 ? (
          <Card className="flex flex-col items-start gap-3">
            <p className="text-sm text-body">
              Chưa cấu hình nguồn Pinterest. Thêm một hoặc nhiều board/trang cá nhân trong Cài đặt để bắt đầu đồng bộ.
            </p>
            <Button asChild variant="secondary" size="sm">
              <Link href={"/admin/settings" as Route}>
                <Settings aria-hidden />
                Mở Cài đặt
              </Link>
            </Button>
          </Card>
        ) : (
          <div>
            <p className="text-caption font-semibold text-body">Nguồn đã cấu hình ({sources.length})</p>
            <ul className="mt-1.5 flex flex-col gap-1 rounded-md bg-surface/60 px-3 py-2">
              {sources.map((source) => (
                <li key={source} className="truncate text-caption text-muted">
                  {source}
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-caption text-muted">Thêm hoặc bớt nguồn trong Cài đặt → Nguồn Pinterest.</p>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium text-ink">Loại ảnh cho lượt nhập này</p>
          <CategoryPicker id="pinterest-category" value={categoryId} disabled={busy} onChange={setCategoryId} />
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
              {summary.sourceErrors > 0 ? ` · ${summary.sourceErrors} nguồn lỗi` : ""}
              {summary.remaining > 0 ? ` · còn ${summary.remaining} ảnh mới` : ""}
            </p>
            {summary.remaining > 0 ? (
              <p className="text-caption text-muted">Bấm “Đồng bộ lại” để lấy tiếp nhóm ảnh còn lại.</p>
            ) : null}
          </Card>
        ) : null}

        {sources.length > 0 ? (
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
        ) : null}
      </div>
    </Sheet>
  );
}
