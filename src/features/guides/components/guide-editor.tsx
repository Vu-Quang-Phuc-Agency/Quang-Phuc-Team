"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clapperboard, ExternalLink, ImagePlus, Pin, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { UNCATEGORIZED_LABEL } from "@/lib/categories";
import { youtubeId } from "@/lib/video";
import { uploadFile } from "@/lib/upload";
import { deleteGuideAction, saveGuideAction, setGuidePinnedAction, setGuideStatusAction } from "../actions";
import { CONTENT_STATUS_LABEL, guideInputSchema, type GuideInput } from "../schemas";
import { useGuideCategories } from "./use-guide-categories";

type Status = "draft" | "published" | "hidden";

type Initial = {
  id: string;
  status: Status;
  values: GuideInput;
  thumbnailName: string | null;
  videoName: string | null;
};

export function GuideEditor({ initial }: { initial?: Initial }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  /** Percent of a large upload; null when none is running. */
  const [progress, setProgress] = useState<number | null>(null);
  /** Saving now would leave out the file that is still on its way. */
  const uploading = busy === "video" || busy === "thumbnail";
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState<Status>(initial?.status ?? "draft");
  const [pinned, setPinned] = useState(Boolean(initial?.values.isPinned));
  const [names, setNames] = useState({
    thumbnail: initial?.thumbnailName ?? null,
    video: initial?.videoName ?? null,
  });

  const form = useForm<GuideInput>({
    resolver: zodResolver(guideInputSchema) as Resolver<GuideInput>,
    defaultValues: initial?.values ?? {
      title: "",
      description: "",
      videoKind: "upload",
      isPinned: false,
      categoryId: null,
    },
  });
  const { register, handleSubmit, setValue, control, formState } = form;
  const categories = useGuideCategories();
  const videoKind = useWatch({ control, name: "videoKind" });
  const previewTitle = useWatch({ control, name: "title" });
  const previewDescription = useWatch({ control, name: "description" });
  const thumbnailFileId = useWatch({ control, name: "thumbnailFileId" });
  const videoFileId = useWatch({ control, name: "videoFileId" });
  const videoEmbedUrl = useWatch({ control, name: "videoEmbedUrl" });
  const errors = formState.errors;

  async function run<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(label);
    try {
      return await fn();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Có lỗi xảy ra. Hãy thử lại.");
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  const save = handleSubmit(async (values) => {
    const result = await run("save", () => saveGuideAction({ ...values, id: initial?.id }));
    if (!result) return;
    if (!result.ok) {
      for (const [name, message] of Object.entries(result.error.fields ?? {})) {
        form.setError(name as keyof GuideInput, { message });
      }
      toast.error(result.error.message);
      return;
    }
    toast.success("Đã lưu video.");
    if (!initial) router.replace(`/admin/guides/${result.data.id}`);
    else router.refresh();
  });

  async function changeStatus(next: Status) {
    if (!initial) return;
    const result = await run("status", () => setGuideStatusAction({ id: initial.id, status: next }));
    if (!result) return;
    if (result.ok) {
      setStatus(result.data.status);
      toast.success(
        next === "published"
          ? "Đã đăng video. Thành viên sẽ thấy ngay."
          : next === "hidden"
            ? "Đã ẩn video."
            : "Đã chuyển về nháp.",
      );
    } else toast.error(result.error.message);
  }

  async function togglePin() {
    if (!initial) return;
    const next = !pinned;
    const result = await run("pin", () => setGuidePinnedAction({ id: initial.id, pinned: next }));
    if (!result) return;
    if (result.ok) {
      setPinned(next);
      setValue("isPinned", next);
      toast.success(next ? "Đã ghim video." : "Đã bỏ ghim.");
    } else toast.error(result.error.message);
  }

  const embedId = videoEmbedUrl ? youtubeId(videoEmbedUrl) : null;

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={status === "published" ? "success" : status === "hidden" ? "warning" : "neutral"}>
            {CONTENT_STATUS_LABEL[status]}
          </Badge>
          {pinned ? (
            <Badge variant="warning">
              <Pin aria-hidden /> Đã ghim
            </Badge>
          ) : null}
        </div>
        {initial ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" loading={busy === "pin"} onClick={togglePin}>
              <Pin aria-hidden />
              {pinned ? "Bỏ ghim" : "Ghim"}
            </Button>
            {status === "published" ? (
              <>
                <Button asChild variant="ghost" size="sm">
                  <a href={`/guides/${initial.id}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden />
                    Xem trước
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={busy === "status"}
                  onClick={() => changeStatus("hidden")}
                >
                  Ẩn video
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={busy === "status"}
                onClick={() => changeStatus("published")}
              >
                Đăng công khai
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon" aria-label="Xóa video" onClick={() => setDeleting(true)}>
              <Trash2 className="text-danger-ink" aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>

      {initial ? (
        <ConfirmSheet
          open={deleting}
          onOpenChange={setDeleting}
          title="Xóa video hướng dẫn?"
          description={`"${initial.values.title}" sẽ bị ẩn khỏi thư viện. Hành động này không thể hoàn tác trên giao diện.`}
          confirmLabel="Xóa video"
          danger
          onConfirm={async () => {
            const result = await deleteGuideAction({ id: initial.id });
            if (result.ok) {
              toast.success("Đã xóa video.");
              router.push("/admin/guides");
              return { ok: true };
            }
            return { ok: false, message: result.error.message };
          }}
        />
      ) : null}

      <Card className="flex flex-col gap-4">
        <h2 className="text-h3 font-semibold text-ink">Thông tin video</h2>
        <div>
          <Label htmlFor="title">Tiêu đề</Label>
          <Input
            id="title"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "title-error" : undefined}
            {...register("title")}
          />
          <FieldError id="title-error">{errors.title?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="description">Mô tả</Label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Video hướng dẫn này giúp gì cho thành viên?"
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? "description-error" : undefined}
            {...register("description")}
          />
          <FieldError id="description-error">{errors.description?.message}</FieldError>
        </div>
        <div className="max-w-sm">
          <Label htmlFor="categoryId">Danh mục</Label>
          <Select id="categoryId" {...register("categoryId", { setValueAs: (value: string) => value || null })}>
            <option value="">{UNCATEGORIZED_LABEL}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <FieldError>{errors.categoryId?.message}</FieldError>
        </div>
        <div>
          <Label>Ảnh đại diện video (thumbnail)</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" loading={busy === "thumbnail"}>
              <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
                <ImagePlus aria-hidden />
                Chọn ảnh
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = ""; // the same file can be picked again after a failure
                    if (!file) return;
                    const uploaded = await run("thumbnail", () => uploadFile(file, "image"));
                    if (uploaded) {
                      setValue("thumbnailFileId", uploaded.id);
                      setNames((n) => ({ ...n, thumbnail: uploaded.originalName }));
                    }
                  }}
                />
              </label>
            </Button>
            <span className="min-w-0 truncate text-sm text-body">{names.thumbnail ?? "Chưa có thumbnail"}</span>
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 text-sm font-medium text-ink">
          <input type="checkbox" className="size-5 accent-brand-ink" {...register("isPinned")} />
          Ghim video nổi bật đầu danh sách
        </label>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-h3 font-semibold text-ink">Nguồn video</h2>
        <div role="radiogroup" aria-label="Nguồn video" className="grid grid-cols-2 gap-2">
          {(
            [
              ["upload", "Tải lên hệ thống"],
              ["embed", "Dán link ngoài"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`flex h-11 cursor-pointer items-center justify-center rounded-full border text-sm font-semibold transition-colors ${
                videoKind === value
                  ? "border-brand bg-brand-tint text-brand-ink shadow-soft"
                  : "border-line bg-card-soft text-body"
              }`}
            >
              <input type="radio" value={value} className="sr-only" {...register("videoKind")} />
              {label}
            </label>
          ))}
        </div>

        {videoKind === "upload" ? (
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="secondary" loading={busy === "video"}>
                <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
                  <Upload aria-hidden />
                  {progress === null ? "Chọn video" : `Đang tải lên ${progress}%`}
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime"
                    className="sr-only"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      const uploaded = await run("video", () => uploadFile(file, "video", setProgress));
                      setProgress(null);
                      if (uploaded) {
                        setValue("videoFileId", uploaded.id);
                        setNames((n) => ({ ...n, video: uploaded.originalName }));
                      }
                    }}
                  />
                </label>
              </Button>
              <span className="min-w-0 truncate text-sm text-body">{names.video ?? "Chưa có video"}</span>
            </div>
            <p className="mt-2 text-sm text-muted">MP4 hoặc MOV, tối đa 200 MB.</p>
            <FieldError>{errors.videoFileId?.message}</FieldError>
          </div>
        ) : (
          <div>
            <Label htmlFor="embed">Link YouTube hoặc TikTok</Label>
            <Input
              id="embed"
              inputMode="url"
              autoCapitalize="none"
              placeholder="https://youtu.be/..."
              aria-invalid={Boolean(errors.videoEmbedUrl)}
              aria-describedby={errors.videoEmbedUrl ? "embed-error" : undefined}
              {...register("videoEmbedUrl")}
            />
            <FieldError id="embed-error">{errors.videoEmbedUrl?.message}</FieldError>
          </div>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Xem trước</h2>
        {videoKind === "upload" && videoFileId ? (
          <video
            controls
            playsInline
            preload="metadata"
            src={`/api/files/${videoFileId}`}
            className="aspect-video w-full rounded-md border border-line bg-night"
          />
        ) : embedId ? (
          <div className="aspect-video w-full overflow-hidden rounded-md border border-line bg-night">
            <iframe
              title={previewTitle || "Video xem trước"}
              src={`https://www.youtube-nocookie.com/embed/${embedId}`}
              className="size-full"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : videoEmbedUrl ? (
          <p className="text-sm break-all text-body">Video sẽ mở tại: {videoEmbedUrl}</p>
        ) : thumbnailFileId ? (
          // eslint-disable-next-line @next/next/no-img-element -- our own file route
          <img
            src={`/api/files/${thumbnailFileId}`}
            alt=""
            className="aspect-video w-full rounded-md border border-line object-cover"
          />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Clapperboard className="size-4" aria-hidden /> Chưa có nội dung để xem trước.
          </p>
        )}
        {previewTitle ? <p className="text-h3 font-semibold text-ink">{previewTitle}</p> : null}
        {previewDescription ? <p className="text-sm whitespace-pre-line text-body">{previewDescription}</p> : null}
      </Card>

      <Button type="submit" size="lg" loading={busy === "save"} disabled={uploading} className="w-full">
        {initial ? "Lưu thay đổi" : "Tạo video (nháp)"}
      </Button>
    </form>
  );
}
