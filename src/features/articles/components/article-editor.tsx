"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, FilePlus2, ImagePlus, Paperclip, Pin, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { formatBytes, toDateInputValue } from "@/lib/format";
import { uploadFile } from "@/lib/upload";
import { deleteArticleAction, saveArticleAction, setArticlePinnedAction, setArticleStatusAction } from "../actions";
import { UNCATEGORIZED_LABEL } from "@/lib/categories";
import { ARTICLE_STATUS_LABEL, articleInputSchema, type ArticleInput } from "../schemas";
import { ArticleContent } from "./article-content";
import { useArticleCategories } from "./use-article-categories";

type Status = "draft" | "published" | "hidden";

type Initial = {
  id: string;
  slug: string;
  status: Status;
  values: ArticleInput;
  coverName: string | null;
  attachmentNames: Record<string, string>;
};

export function ArticleEditor({ initial }: { initial?: Initial }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState<Status>(initial?.status ?? "draft");
  const [pinned, setPinned] = useState(Boolean(initial?.values.isPinned));
  const [coverName, setCoverName] = useState(initial?.coverName ?? null);
  const [attachmentMeta, setAttachmentMeta] = useState<Record<string, { name: string; size: number }>>(
    Object.fromEntries(Object.entries(initial?.attachmentNames ?? {}).map(([id, name]) => [id, { name, size: 0 }])),
  );

  const form = useForm<ArticleInput>({
    resolver: zodResolver(articleInputSchema) as Resolver<ArticleInput>,
    defaultValues: initial?.values ?? {
      title: "",
      summary: "",
      body: "",
      categoryId: null,
      source: "",
      contentUpdatedAt: toDateInputValue(new Date()),
      attachments: [],
      isPinned: false,
    },
  });
  const { register, handleSubmit, setValue, control, formState } = form;
  const categories = useArticleCategories();
  const attachments = useFieldArray({ control, name: "attachments" });
  const body = useWatch({ control, name: "body" });
  const coverFileId = useWatch({ control, name: "coverFileId" });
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
    const result = await run("save", () => saveArticleAction({ ...values, id: initial?.id }));
    if (!result) return;
    if (!result.ok) {
      for (const [name, message] of Object.entries(result.error.fields ?? {})) {
        form.setError(name as keyof ArticleInput, { message });
      }
      toast.error(result.error.message);
      return;
    }
    toast.success("Đã lưu bài viết.");
    if (!initial) router.replace(`/admin/articles/${result.data.id}`);
    else router.refresh();
  });

  async function changeStatus(next: Status) {
    if (!initial) return;
    const result = await run("status", () => setArticleStatusAction({ id: initial.id, status: next }));
    if (!result) return;
    if (result.ok) {
      setStatus(next);
      toast.success(
        next === "published" ? "Đã đăng bài viết." : next === "hidden" ? "Đã ẩn bài viết." : "Đã chuyển về nháp.",
      );
    } else toast.error(result.error.message);
  }

  async function togglePin() {
    if (!initial) return;
    const next = !pinned;
    const result = await run("pin", () => setArticlePinnedAction({ id: initial.id, pinned: next }));
    if (!result) return;
    if (result.ok) {
      setPinned(next);
      setValue("isPinned", next);
      toast.success(next ? "Đã ghim bài viết." : "Đã bỏ ghim.");
    } else toast.error(result.error.message);
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={status === "published" ? "success" : status === "hidden" ? "warning" : "neutral"}>
            {ARTICLE_STATUS_LABEL[status]}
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
                  <a href={`/articles/${initial.slug}`} target="_blank" rel="noopener noreferrer">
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
                  Ẩn bài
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
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Xóa bài viết"
              onClick={() => setDeleting(true)}
            >
              <Trash2 className="text-danger-ink" aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>

      {initial ? (
        <ConfirmSheet
          open={deleting}
          onOpenChange={setDeleting}
          title="Xóa bài viết?"
          description={`"${initial.values.title}" sẽ bị ẩn khỏi thư viện.`}
          confirmLabel="Xóa bài viết"
          danger
          onConfirm={async () => {
            const result = await deleteArticleAction({ id: initial.id });
            if (result.ok) {
              toast.success("Đã xóa bài viết.");
              router.push("/admin/articles");
              return { ok: true };
            }
            return { ok: false, message: result.error.message };
          }}
        />
      ) : null}

      <Card className="flex flex-col gap-4">
        <h2 className="text-h3 font-semibold text-ink">Thông tin bài viết</h2>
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
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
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
            <Label htmlFor="contentUpdatedAt">Ngày cập nhật nội dung</Label>
            <Input id="contentUpdatedAt" type="date" {...register("contentUpdatedAt")} />
            <FieldError>{errors.contentUpdatedAt?.message}</FieldError>
          </div>
        </div>
        <div>
          <Label htmlFor="summary">Tóm tắt ngắn</Label>
          <Textarea id="summary" rows={2} {...register("summary")} />
          <FieldError>{errors.summary?.message}</FieldError>
        </div>
        <div>
          <Label>Ảnh bìa</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" loading={busy === "cover"}>
              <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
                <ImagePlus aria-hidden />
                Chọn ảnh
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const uploaded = await run("cover", () => uploadFile(file, "image"));
                    if (uploaded) {
                      setValue("coverFileId", uploaded.id);
                      setCoverName(uploaded.originalName);
                    }
                  }}
                />
              </label>
            </Button>
            <span className="min-w-0 truncate text-sm text-body">{coverName ?? "Chưa có ảnh bìa"}</span>
            {coverFileId ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setValue("coverFileId", null)}>
                Bỏ ảnh
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-h3 font-semibold text-ink">Nội dung</h2>
          <span className="text-caption text-muted">
            Hỗ trợ ## tiêu đề, - gạch đầu dòng, 1. danh sách, &gt; trích dẫn
          </span>
        </div>
        <Textarea
          id="body"
          rows={18}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={errors.body ? "body-error" : undefined}
          className="font-mono text-sm"
          {...register("body")}
        />
        <FieldError id="body-error">{errors.body?.message}</FieldError>
        {body?.trim() ? (
          <details className="rounded-md border border-line bg-card-soft p-3">
            <summary className="cursor-pointer text-sm font-semibold text-brand-ink">Xem trước nội dung</summary>
            <div className="mt-3">
              <ArticleContent body={body} />
            </div>
          </details>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-h3 font-semibold text-ink">Tệp đính kèm</h2>
          <Button asChild variant="secondary" size="sm" loading={busy === "attachment"}>
            <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
              <FilePlus2 aria-hidden />
              Thêm tệp
              <input
                type="file"
                className="sr-only"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const purpose = file.type.startsWith("image/") ? "image" : "document";
                  const uploaded = await run("attachment", () => uploadFile(file, purpose));
                  if (uploaded) {
                    attachments.append({ fileId: uploaded.id, name: uploaded.originalName });
                    setAttachmentMeta((meta) => ({
                      ...meta,
                      [uploaded.id]: { name: uploaded.originalName, size: file.size },
                    }));
                  }
                  event.target.value = "";
                }}
              />
            </label>
          </Button>
        </div>
        <FieldError>{errors.attachments?.message ?? errors.attachments?.root?.message}</FieldError>
        {attachments.fields.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Paperclip className="size-4" aria-hidden /> Chưa có tệp đính kèm.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {attachments.fields.map((field, index) => {
              const meta = attachmentMeta[field.fileId];
              return (
                <li key={field.id} className="flex items-start gap-2 rounded-md border border-line bg-card-soft p-2.5">
                  <span className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface">
                    <Paperclip className="size-4 text-muted" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Input
                      aria-label={`Tên tệp đính kèm ${index + 1}`}
                      {...register(`attachments.${index}.name`)}
                      className="h-10"
                    />
                    <p className="mt-1 text-caption text-muted">
                      {meta?.size ? formatBytes(meta.size) : "Tệp đã tải lên"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Xóa tệp đính kèm ${index + 1}`}
                    onClick={() => attachments.remove(index)}
                  >
                    <Trash2 className="text-danger-ink" aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <div>
          <Label htmlFor="source">Nguồn tham khảo</Label>
          <Input id="source" placeholder="Tên tài liệu hoặc đường dẫn nguồn" {...register("source")} />
          <FieldError>{errors.source?.message}</FieldError>
        </div>
        <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 text-sm font-medium text-ink">
          <input type="checkbox" className="size-5 accent-brand-ink" {...register("isPinned")} />
          Ghim bài viết nổi bật
        </label>
      </Card>

      <Button type="submit" size="lg" loading={busy === "save"} className="w-full">
        {initial ? "Lưu thay đổi" : "Tạo bài viết (nháp)"}
      </Button>
    </form>
  );
}
