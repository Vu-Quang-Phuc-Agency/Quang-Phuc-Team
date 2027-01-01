"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { UNCATEGORIZED_LABEL } from "@/lib/categories";
import { uploadFile } from "@/lib/upload";
import { fileImageUrl } from "@/lib/image-url";
import { updateTrendAction } from "../actions";
import { useTrendCategories } from "./use-trend-categories";

export type EditableTrend = {
  id: string;
  title: string;
  note: string;
  categoryId: string | null;
  coverUrl: string | null;
  coverFileId: string | null;
};

/** Admin edit of a trend: title, cover, note, category (docs/01-scope.md §12.3). */
export function TrendEditSheet({ trend, onClose }: { trend: EditableTrend | null; onClose: () => void }) {
  return (
    <Sheet
      open={trend !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Sửa trend"
      description="Thành viên thấy thay đổi ngay sau khi lưu."
    >
      {trend ? <TrendEditForm key={trend.id} trend={trend} onDone={onClose} /> : null}
    </Sheet>
  );
}

function TrendEditForm({ trend, onDone }: { trend: EditableTrend; onDone: () => void }) {
  const queryClient = useQueryClient();
  const categories = useTrendCategories();
  const [title, setTitle] = useState(trend.title);
  const [note, setNote] = useState(trend.note);
  const [categoryId, setCategoryId] = useState(trend.categoryId ?? "");
  const [coverFileId, setCoverFileId] = useState(trend.coverFileId);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const preview = coverFileId ? fileImageUrl(coverFileId, 480) : `/api/trends/${trend.id}/cover`;

  async function pickCover(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Chỉ nhận ảnh JPG, PNG hoặc WEBP.");
      return;
    }
    setUploading(true);
    try {
      setCoverFileId((await uploadFile(file, "image")).id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tải ảnh lên thất bại. Hãy thử lại.");
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await updateTrendAction({ id: trend.id, title, note, categoryId: categoryId || null, coverFileId });
    setSaving(false);
    if (!result.ok) {
      setErrors(result.error.fields ?? {});
      toast.error(result.error.message);
      return;
    }
    toast.success("Đã lưu trend.");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["trend-queue"] }),
      queryClient.invalidateQueries({ queryKey: ["trends"] }),
    ]);
    onDone();
  }

  return (
    <form onSubmit={(event) => void save(event)} className="flex flex-col gap-4">
      <div className="flex gap-3">
        <div className="flex aspect-[9/16] w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote thumbnail or our own file route
            <img src={preview} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-6 text-muted" aria-hidden />
          )}
        </div>
        <div className="flex flex-col justify-center gap-2">
          <p className="text-sm font-medium text-ink">Ảnh bìa</p>
          <Button asChild variant="secondary" size="sm" loading={uploading}>
            <label className="cursor-pointer">
              <ImagePlus aria-hidden />
              Tải ảnh lên
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => {
                  void pickCover(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
          </Button>
          {coverFileId ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setCoverFileId(null)}>
              <RotateCcw aria-hidden />
              Dùng ảnh gốc
            </Button>
          ) : null}
        </div>
      </div>

      <div>
        <Label htmlFor="trend-title">Tiêu đề</Label>
        <Input
          id="trend-title"
          value={title}
          maxLength={200}
          aria-invalid={errors.title ? true : undefined}
          onChange={(event) => setTitle(event.target.value)}
        />
        <FieldError>{errors.title}</FieldError>
      </div>

      <div>
        <Label htmlFor="trend-category">Danh mục</Label>
        <Select id="trend-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">{UNCATEGORIZED_LABEL}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <FieldError>{errors.categoryId}</FieldError>
      </div>

      <div>
        <Label htmlFor="trend-note">Ghi chú cho thành viên</Label>
        <Textarea
          id="trend-note"
          rows={3}
          value={note}
          maxLength={200}
          aria-invalid={errors.note ? true : undefined}
          onChange={(event) => setNote(event.target.value)}
        />
        <FieldError>{errors.note}</FieldError>
      </div>

      <Button type="submit" loading={saving} disabled={uploading}>
        Lưu thay đổi
      </Button>
    </form>
  );
}
