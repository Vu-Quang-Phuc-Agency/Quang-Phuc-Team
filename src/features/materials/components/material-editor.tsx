"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Pin, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import {
  deleteMaterialAction,
  setMaterialPinnedAction,
  setMaterialStatusAction,
  setMaterialsCategoryAction,
  updateMaterialAction,
} from "../actions";
import { categoryLabel } from "@/lib/categories";
import { fileImageUrl } from "@/lib/image-url";
import { MATERIAL_STATUS_LABEL, materialUpdateSchema } from "../schemas";
import { CategoryPicker, useMaterialCategories } from "./category-picker";

type Status = "draft" | "published" | "hidden";

type Values = { title: string; description: string };

export function MaterialEditor({
  material,
}: {
  material: {
    id: string;
    status: Status;
    categoryId: string | null;
    isPinned: boolean;
    processedFileId: string;
    processedName: string | null;
    fitMode: "crop" | "fit";
    originalWidth: number;
    originalHeight: number;
    cropPosition: number;
    values: Values;
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState<Status>(material.status);
  const [pinned, setPinned] = useState(material.isPinned);
  const [categoryId, setCategoryId] = useState<string | null>(material.categoryId);
  const { categories } = useMaterialCategories();
  const form = useForm<Values>({
    resolver: zodResolver(materialUpdateSchema.omit({ id: true })) as Resolver<Values>,
    defaultValues: material.values,
  });
  const { register, handleSubmit, control, formState } = form;
  const title = useWatch({ control, name: "title" });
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
    const result = await run("save", () => updateMaterialAction({ ...values, id: material.id }));
    if (!result) return;
    if (result.ok) {
      toast.success("Đã lưu thông tin ảnh.");
      router.refresh();
    } else toast.error(result.error.message);
  });

  async function changeStatus(next: Status) {
    const result = await run("status", () => setMaterialStatusAction({ id: material.id, status: next }));
    if (!result) return;
    if (result.ok) {
      setStatus(next);
      toast.success(next === "published" ? "Đã đăng ảnh." : next === "hidden" ? "Đã ẩn ảnh." : "Đã chuyển về nháp.");
    } else toast.error(result.error.message);
  }

  async function changeCategory(next: string | null) {
    if (next === categoryId || busy !== null) return;
    const result = await run("category", () => setMaterialsCategoryAction({ ids: [material.id], categoryId: next }));
    if (!result) return;
    if (result.ok) {
      setCategoryId(next);
      toast.success(`Đã chuyển sang "${categoryLabel(categories, next)}".`);
    } else toast.error(result.error.message);
  }

  async function togglePin() {
    const next = !pinned;
    const result = await run("pin", () => setMaterialPinnedAction({ id: material.id, pinned: next }));
    if (!result) return;
    if (result.ok) {
      setPinned(next);
      toast.success(next ? "Đã ghim ảnh." : "Đã bỏ ghim.");
    } else toast.error(result.error.message);
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={status === "published" ? "success" : status === "hidden" ? "warning" : "neutral"}>
            {MATERIAL_STATUS_LABEL[status]}
          </Badge>
          {pinned ? (
            <Badge variant="warning">
              <Pin aria-hidden /> Đã ghim
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" loading={busy === "pin"} onClick={togglePin}>
            <Pin aria-hidden />
            {pinned ? "Bỏ ghim" : "Ghim"}
          </Button>
          {status === "published" ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={busy === "status"}
              onClick={() => changeStatus("hidden")}
            >
              Ẩn ảnh
            </Button>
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
          <Button type="button" variant="ghost" size="icon" aria-label="Xóa ảnh" onClick={() => setDeleting(true)}>
            <Trash2 className="text-danger-ink" aria-hidden />
          </Button>
        </div>
      </div>

      <ConfirmSheet
        open={deleting}
        onOpenChange={setDeleting}
        title="Xóa ảnh tư liệu?"
        description={`"${material.values.title}" sẽ bị ẩn khỏi kho tư liệu.`}
        confirmLabel="Xóa ảnh"
        danger
        onConfirm={async () => {
          const result = await deleteMaterialAction({ id: material.id });
          if (result.ok) {
            toast.success("Đã xóa ảnh.");
            router.push("/admin/materials");
            return { ok: true };
          }
          return { ok: false, message: result.error.message };
        }}
      />

      <Card className="flex flex-col gap-4 sm:flex-row">
        <div className="mx-auto w-fit max-w-44 shrink-0 overflow-hidden rounded-md border border-line bg-surface sm:mx-0">
          {material.processedFileId ? (
            // eslint-disable-next-line @next/next/no-img-element -- our own file route
            <img
              src={fileImageUrl(material.processedFileId, 1080)}
              alt={title || "Ảnh tư liệu"}
              className="block max-h-56 w-auto max-w-full object-contain"
            />
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <CategoryPicker
            id="material-category"
            value={categoryId}
            disabled={busy !== null}
            onChange={(next) => void changeCategory(next)}
            className="max-w-xs"
          />
          <div>
            <Label htmlFor="title">Tên ảnh</Label>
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
              rows={3}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? "description-error" : undefined}
              {...register("description")}
            />
            <FieldError id="description-error">{errors.description?.message}</FieldError>
          </div>
          <p className="text-caption text-muted">
            Nguồn {material.originalWidth}×{material.originalHeight} · Xử lý{" "}
            {material.fitMode === "fit" ? "Fit" : `Crop tại ${material.cropPosition}%`} ·{" "}
            {material.processedName ?? "ảnh tư liệu"}
          </p>
          {status === "published" ? (
            <Button asChild variant="ghost" size="sm" className="w-fit">
              <a href={`/materials/${material.id}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden />
                Xem trên thư viện
              </a>
            </Button>
          ) : null}
        </div>
      </Card>

      <Button type="submit" size="lg" loading={busy === "save"} className="w-full">
        Lưu thay đổi
      </Button>
    </form>
  );
}
