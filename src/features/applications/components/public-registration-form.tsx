"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, CheckCircle2, Send, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { FieldError } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import type { ThongtinFormSettings } from "@/lib/thongtin-config";
import { submitApplicationAction } from "../actions";
import { APPLICATION_STATUS_LABEL, createApplicationSchema, type CreateApplicationInput } from "../schemas";
import { ApplicationFields } from "./application-fields";
import { ApplicationSummary } from "./application-summary";

type Submitted = { code: string };

export function PublicRegistrationForm({ settings }: { settings: ThongtinFormSettings }) {
  const [success, setSuccess] = useState<Submitted | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  /** Validated values waiting for the applicant's final confirmation. */
  const [review, setReview] = useState<CreateApplicationInput | null>(null);
  const [sending, setSending] = useState(false);
  const successRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const form = useForm<CreateApplicationInput>({
    resolver: zodResolver(createApplicationSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      capcutId: "",
      capcutUid: "",
      birthDate: "",
      contactEmail: "",
      confirmed: false,
      agreed: false,
      website: "",
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = form;

  useEffect(() => {
    if (success) successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [success]);

  useEffect(() => {
    if (generalError) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [generalError]);

  if (!settings.registrationEnabled) {
    return (
      <Card className="flex flex-col items-start gap-3 p-5 sm:p-7">
        <Badge variant="warning">Tạm đóng</Badge>
        <h2 className="text-h3 font-semibold text-ink">Biểu mẫu đăng ký đang tạm đóng</h2>
        <p className="text-sm text-body">
          Ban quản trị chưa mở đợt đăng ký mới. Bạn có thể theo dõi fanpage hoặc liên hệ trực tiếp để được thông báo.
        </p>
      </Card>
    );
  }

  if (success) {
    return (
      <div ref={successRef}>
        <Card className="flex flex-col items-start gap-4 p-5 sm:p-7">
          <span className="flex size-12 items-center justify-center rounded-full bg-success-tint text-success-ink">
            <CheckCircle2 className="size-6" aria-hidden />
          </span>
          <div>
            <h2 className="text-h2 font-semibold text-ink">Đã gửi hồ sơ</h2>
            <p className="mt-1 text-sm text-body">{settings.registrationSuccessMessage}</p>
          </div>
          <div className="w-full rounded-md border border-line bg-surface/60 px-4 py-3">
            <p className="text-caption font-semibold tracking-wide text-muted uppercase">Mã hồ sơ</p>
            <p className="text-xl mt-1 font-mono font-bold tracking-wide text-ink">{success.code}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CopyButton text={success.code} label="Sao chép mã" />
              <Badge variant="warning">{APPLICATION_STATUS_LABEL.PENDING_APPROVAL}</Badge>
            </div>
          </div>
          <p className="text-sm text-body">Lưu lại mã này để đối chiếu khi cần liên hệ ban quản trị.</p>
          <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
            <Link href="/">Về trang chủ</Link>
          </Button>
        </Card>
      </div>
    );
  }

  // Submitting only opens the review step; nothing is sent until the applicant confirms.
  const openReview = handleSubmit((values) => {
    setGeneralError(null);
    setReview(values);
  });

  async function send() {
    if (!review || sending) return;
    setSending(true);
    try {
      const result = await submitApplicationAction(review);
      if (result.ok) {
        setSuccess({ code: result.data.code });
        return;
      }
      for (const [name, message] of Object.entries(result.error.fields ?? {})) {
        if (name === "_" || name === "website") continue;
        setError(name as keyof CreateApplicationInput, { message });
      }
      setGeneralError(result.error.message);
    } catch {
      setGeneralError("Không gửi được hồ sơ. Hãy kiểm tra kết nối mạng rồi thử lại.");
    } finally {
      setReview(null);
      setSending(false);
    }
  }

  return (
    <FormProvider {...form}>
      <Card className="p-5 sm:p-7">
        <form onSubmit={openReview} noValidate className="flex flex-col gap-6">
          {generalError ? (
            <p ref={errorRef} role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
              {generalError}
            </p>
          ) : null}

          <section className="flex flex-col gap-5">
            <div>
              <h2 className="text-h3 font-semibold text-ink">Điền thông tin đăng ký</h2>
              <p className="mt-1 text-sm text-body">Tất cả các mục đều bắt buộc. Hãy điền đúng thông tin của bạn.</p>
            </div>
            <ApplicationFields idPrefix="reg" />
          </section>

          <div className="flex flex-col gap-3 border-t border-line-soft pt-5">
            <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand-strong)]"
                {...register("confirmed")}
              />
              <span>Tôi xác nhận các thông tin trên là chính xác và chịu trách nhiệm về nội dung đã gửi.</span>
            </label>
            <FieldError>{errors.confirmed?.message}</FieldError>
            <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand-strong)]"
                {...register("agreed")}
              />
              <span>Tôi đồng ý để Agency Quang Phúc dùng thông tin này cho việc xét duyệt và quản lý thành viên.</span>
            </label>
            <FieldError>{errors.agreed?.message}</FieldError>
          </div>

          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
            {...register("website")}
          />

          <Button type="submit" size="lg" className="w-full">
            Kiểm tra và gửi hồ sơ
            <ArrowRight aria-hidden />
          </Button>
        </form>
      </Card>

      <Sheet
        open={review !== null}
        onOpenChange={(open) => {
          if (!open && !sending) setReview(null);
        }}
        title="Kiểm tra kỹ trước khi gửi"
      >
        {review ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 rounded-md bg-warning-tint px-4 py-3 text-sm text-warning-ink">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
              <p>
                Agency dùng thông tin này để xác minh tài khoản CapCut, liên hệ và ghi nhận quyền lợi của bạn trong
                team. Nếu CapCut ID, UID hoặc số Zalo bị sai, quyền lợi của bạn sau này có thể bị ảnh hưởng. Hãy đọc lại
                từng mục trước khi gửi nhé.
              </p>
            </div>
            <ApplicationSummary details={review} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                size="lg"
                variant="secondary"
                disabled={sending}
                onClick={() => setReview(null)}
                className="order-2 sm:order-1"
              >
                <ArrowLeft aria-hidden />
                Quay lại sửa
              </Button>
              <Button type="button" size="lg" loading={sending} onClick={send} className="order-1 sm:order-2">
                {sending ? null : <Send aria-hidden />}
                {sending ? "Đang gửi…" : "Xác nhận và gửi"}
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </FormProvider>
  );
}
