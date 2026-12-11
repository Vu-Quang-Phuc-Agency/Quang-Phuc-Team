"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, MessageSquarePlus, Paperclip, ShieldCheck, X } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ThongtinFormSettings } from "@/lib/thongtin-config";
import { submitFeedbackAction } from "../actions";
import { FEEDBACK_CATEGORY_LABEL, createFeedbackSchema, type CreateFeedbackInput } from "../schemas";

const MAX_BYTES = 10 * 1024 * 1024;

type Uploaded = { id: string; originalName: string };

async function uploadAttachment(file: File): Promise<Uploaded> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/feedback/upload", { method: "POST", body: form });
  const json = (await response.json().catch(() => null)) as
    { ok: true; data: Uploaded } | { ok: false; error: { message?: string } } | null;
  if (!json) throw new Error("Tải tệp thất bại. Hãy thử lại.");
  if (!json.ok) throw new Error(json.error.message ?? "Tải tệp thất bại. Hãy thử lại.");
  return json.data;
}

export function PublicFeedbackForm({ settings }: { settings: ThongtinFormSettings }) {
  const [success, setSuccess] = useState<{ code: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploaded, setUploaded] = useState<Uploaded | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateFeedbackInput>({
    resolver: zodResolver(createFeedbackSchema),
    defaultValues: {
      fullName: "",
      contact: "",
      title: "",
      category: "suggestion",
      content: "",
      attachmentId: null,
      website: "",
    },
  });

  if (!settings.feedbackEnabled) {
    return (
      <Card className="flex flex-col items-start gap-3 p-5 sm:p-7">
        <Badge variant="warning">Tạm đóng</Badge>
        <h2 className="text-h3 font-semibold text-ink">Biểu mẫu góp ý đang tạm đóng</h2>
        <p className="text-sm text-body">Ban quản trị đang tạm dừng nhận góp ý. Vui lòng quay lại sau.</p>
      </Card>
    );
  }

  if (success) {
    return (
      <Card className="flex flex-col items-start gap-4 p-5 sm:p-7">
        <span className="flex size-12 items-center justify-center rounded-full bg-success-tint text-success-ink">
          <CheckCircle2 className="size-6" aria-hidden />
        </span>
        <div>
          <h2 className="text-h2 font-semibold text-ink">Đã gửi góp ý</h2>
          <p className="mt-1 text-sm text-body">{settings.feedbackSuccessMessage}</p>
        </div>
        <div className="w-full rounded-md border border-line bg-surface/60 px-4 py-3">
          <p className="text-caption font-semibold tracking-wide text-muted uppercase">Mã góp ý</p>
          <p className="text-xl mt-1 font-mono font-bold tracking-wide text-ink">{success.code}</p>
          <div className="mt-3">
            <CopyButton text={success.code} label="Sao chép mã" />
          </div>
        </div>
        <p className="text-sm text-body">
          Ban quản trị sẽ xem xét và phản hồi qua thông tin liên hệ bạn đã cung cấp. Cảm ơn bạn đã chia sẻ.
        </p>
        <Button type="button" variant="secondary" size="lg" onClick={() => setSuccess(null)}>
          Gửi góp ý khác
        </Button>
      </Card>
    );
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const next = event.target.files?.[0] ?? null;
    if (!next) {
      setFile(null);
      setUploaded(null);
      return;
    }
    if (next.size > MAX_BYTES) {
      setFileError("Tệp đính kèm tối đa 10 MB.");
      event.target.value = "";
      return;
    }
    setFile(next);
    setUploaded(null);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setFileError(null);
    let attachmentId = uploaded?.id ?? null;
    if (file && !uploaded) {
      try {
        const result = await uploadAttachment(file);
        setUploaded(result);
        attachmentId = result.id;
      } catch (uploadError) {
        setFileError(uploadError instanceof Error ? uploadError.message : "Tải tệp thất bại. Hãy thử lại.");
        return;
      }
    }

    const result = await submitFeedbackAction({ ...values, attachmentId });
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [field, message] of Object.entries(fields)) {
        if (field === "website" || field === "_") continue;
        if (["fullName", "contact", "title", "category", "content", "attachmentId", "website"].includes(field)) {
          setError(field as keyof CreateFeedbackInput, { message });
        }
      }
      setFormError(result.error.message);
      return;
    }
    reset();
    setFile(null);
    setUploaded(null);
    setSuccess({ code: result.data.code });
  });

  return (
    <Card className="p-5 sm:p-7">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <div className="flex items-start gap-3 rounded-md bg-brand-tint px-4 py-3 text-sm text-brand-ink">
          <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>Thông tin của bạn chỉ dùng để ban quản trị tiếp nhận và xử lý góp ý.</p>
        </div>

        {formError ? (
          <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
            {formError}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="fb-name">Họ tên</Label>
            <Input id="fb-name" autoComplete="name" aria-invalid={Boolean(errors.fullName)} {...register("fullName")} />
            <FieldError>{errors.fullName?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="fb-contact">Email hoặc số điện thoại</Label>
            <Input
              id="fb-contact"
              autoComplete="email"
              inputMode="email"
              placeholder="email@example.com hoặc 09xx…"
              aria-invalid={Boolean(errors.contact)}
              {...register("contact")}
            />
            <FieldError>{errors.contact?.message}</FieldError>
          </div>
        </div>

        <div>
          <Label htmlFor="fb-title">Tiêu đề</Label>
          <Input
            id="fb-title"
            placeholder="Tóm tắt ngắn gọn nội dung bạn muốn gửi"
            aria-invalid={Boolean(errors.title)}
            {...register("title")}
          />
          <FieldError>{errors.title?.message}</FieldError>
        </div>

        <div>
          <Label htmlFor="fb-category">Loại góp ý</Label>
          <Select id="fb-category" {...register("category")}>
            {Object.entries(FEEDBACK_CATEGORY_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="fb-content">Nội dung</Label>
          <Textarea
            id="fb-content"
            rows={6}
            placeholder="Mô tả càng rõ càng tốt: vấn đề bạn gặp, thời điểm và mong muốn của bạn…"
            aria-invalid={Boolean(errors.content)}
            {...register("content")}
          />
          <FieldError>{errors.content?.message}</FieldError>
        </div>

        <div>
          <Label htmlFor="fb-file">Tệp đính kèm (không bắt buộc)</Label>
          <input
            key={file ? "has-file" : "empty-file"}
            id="fb-file"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,application/zip"
            className="sr-only"
            onChange={onFileChange}
          />
          {file ? (
            <div className="flex items-center justify-between gap-3 rounded-sm border border-line bg-card px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                {uploaded ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success-ink" aria-hidden />
                ) : (
                  <Paperclip className="size-4 shrink-0 text-muted" aria-hidden />
                )}
                <span className="truncate text-ink">{file.name}</span>
                <span className="shrink-0 text-caption text-muted">{formatBytes(file.size)}</span>
              </span>
              <button
                type="button"
                aria-label="Bỏ tệp đính kèm"
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
                onClick={() => {
                  setFile(null);
                  setUploaded(null);
                }}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <label htmlFor="fb-file" className={cn(buttonVariants({ variant: "secondary" }), "w-full cursor-pointer")}>
              <Paperclip aria-hidden />
              Chọn ảnh, PDF hoặc ZIP
            </label>
          )}
          <p className="mt-1 text-caption text-muted">Tối đa 10 MB. Ảnh JPG, PNG, WebP hoặc tệp PDF, ZIP.</p>
          <FieldError>{fileError ?? undefined}</FieldError>
        </div>

        <div className="flex flex-col gap-3 border-t border-line-soft pt-5">
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
            {...register("website")}
          />
          <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
            {isSubmitting ? null : <MessageSquarePlus aria-hidden />}
            {isSubmitting ? (uploaded || !file ? "Đang gửi góp ý…" : "Đang tải tệp…") : "Gửi góp ý"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
