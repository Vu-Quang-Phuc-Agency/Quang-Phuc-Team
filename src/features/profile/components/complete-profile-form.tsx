"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Camera, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toaster";
import { CAPCUT_UID_HELP_URL, CREATOR_REGIONS, REGION_LABELS, type CreatorRegion } from "@/lib/creator-fields";
import { uploadFile } from "@/lib/upload";
import { completeProfile } from "../actions";
import { completeProfileSchema, type CompleteProfileInput } from "../schemas";

type Props = {
  defaults: {
    name: string;
    phone: string;
    contactEmail: string;
    facebookUrl: string;
    capcutId: string;
    capcutUid: string;
    birthDate: string;
    region: CreatorRegion | undefined;
  };
};

function RequiredMark() {
  return (
    <span aria-hidden className="text-danger-ink">
      *
    </span>
  );
}

export function CompleteProfileForm({ defaults }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const previousStep = useRef<1 | 2>(1);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<CompleteProfileInput>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues: { ...defaults, tiktok: "", avatarFileId: "" },
  });

  const required = useWatch({ control, name: ["name", "phone", "birthDate", "region", "capcutId", "capcutUid"] });
  const name = required[0];
  const requiredFilled = required.filter((value) => value?.trim()).length;

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [step]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  async function goNext() {
    if (!(await trigger(["name", "phone", "birthDate", "region"]))) return;
    setStep(2);
  }

  function goBack() {
    setStep(1);
  }

  const onSubmit = handleSubmit(async (values) => {
    const result = await completeProfile(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [field, message] of Object.entries(fields)) {
        setError(field as keyof CompleteProfileInput, { message });
      }
      if (fields.name || fields.phone || fields.birthDate || fields.region || fields.avatarFileId) setStep(1);
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Hồ sơ đã hoàn tất. Chào mừng bạn!");
    router.replace("/overview");
    router.refresh();
  });

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-5"
      onKeyDown={(event) => {
        if (step !== 1 || event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        void goNext();
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption font-semibold text-brand-ink">Bước {step}/2</p>
          <p className="text-caption font-medium text-muted">
            {requiredFilled}/{required.length} thông tin bắt buộc
          </p>
        </div>
        <Progress value={(requiredFilled / required.length) * 100} label="Tiến độ hoàn thiện hồ sơ" className="h-1.5" />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 aria-live="polite" className="text-h3 font-semibold text-ink">
            {step === 1 ? "Thông tin cơ bản" : "Kênh & liên hệ"}
          </h2>
          <p className="mt-0.5 text-caption text-muted">
            {step === 1 ? "Ảnh và thông tin để team nhận ra bạn." : "Cho team biết kênh làm việc của bạn."}
          </p>
        </div>
        {step === 2 ? (
          <Button type="button" variant="ghost" size="sm" onClick={goBack} className="-mr-2 shrink-0">
            <ArrowLeft aria-hidden />
            Quay lại
          </Button>
        ) : null}
      </div>

      {step === 1 ? (
        <Fragment key="step-1">
          <div className="flex items-center gap-4 rounded-md bg-surface/50 p-3">
            <div className="relative shrink-0">
              <Avatar name={name || "?"} src={preview} size={64} className="ring-4" />
              {preview ? (
                <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-success-tint text-success-ink ring-2 ring-card">
                  <Check className="size-4" aria-hidden />
                </span>
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Ảnh đại diện</p>
              <p className="mt-0.5 text-caption text-muted">Không bắt buộc · JPG, PNG hoặc WebP, tối đa 10 MB.</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={uploading}
                onClick={() => avatarInputRef.current?.click()}
                className="mt-2"
              >
                <Camera aria-hidden />
                {preview ? "Đổi ảnh" : "Chọn ảnh"}
              </Button>
              <FieldError>{errors.avatarFileId?.message}</FieldError>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const uploaded = await uploadFile(file, "avatar");
                    setValue("avatarFileId", uploaded.id, { shouldValidate: true });
                    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
                    previewUrlRef.current = URL.createObjectURL(file);
                    setPreview(previewUrlRef.current);
                    toast.success("Đã tải ảnh đại diện.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Không tải được ảnh. Hãy thử lại.");
                  } finally {
                    setUploading(false);
                    e.target.value = "";
                  }
                }}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="complete-name">
              Họ tên <RequiredMark />
            </Label>
            <Input
              id="complete-name"
              autoComplete="name"
              aria-required="true"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "complete-name-error" : undefined}
              defaultValue={defaults.name}
              {...register("name")}
            />
            <FieldError id="complete-name-error">{errors.name?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="complete-phone">
              Số điện thoại <RequiredMark />
            </Label>
            <Input
              id="complete-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="09xx xxx xxx"
              aria-required="true"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "complete-phone-error" : undefined}
              defaultValue={defaults.phone}
              {...register("phone")}
            />
            <FieldError id="complete-phone-error">{errors.phone?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="complete-birth-date">
              Ngày sinh <RequiredMark />
            </Label>
            <Input
              id="complete-birth-date"
              type="date"
              min="1900-01-01"
              autoComplete="bday"
              aria-required="true"
              aria-invalid={Boolean(errors.birthDate)}
              aria-describedby={errors.birthDate ? "complete-birth-date-error" : undefined}
              {...register("birthDate")}
            />
            <FieldError id="complete-birth-date-error">{errors.birthDate?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="complete-region">
              Khu vực <RequiredMark />
            </Label>
            <Select
              id="complete-region"
              aria-required="true"
              aria-invalid={Boolean(errors.region)}
              aria-describedby={errors.region ? "complete-region-error" : undefined}
              {...register("region")}
            >
              <option value="">Chọn khu vực</option>
              {CREATOR_REGIONS.map((region) => (
                <option key={region} value={region}>
                  {REGION_LABELS[region]}
                </option>
              ))}
            </Select>
            <FieldError id="complete-region-error">{errors.region?.message}</FieldError>
          </div>

          <Button type="button" size="lg" onClick={goNext} disabled={uploading} className="mt-1 w-full">
            Tiếp tục
            <ArrowRight aria-hidden />
          </Button>
        </Fragment>
      ) : (
        <Fragment key="step-2">
          <div>
            <Label htmlFor="complete-capcut">
              CapCut ID <RequiredMark />
            </Label>
            <Input
              id="complete-capcut"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="vd: quangphuc.capcut"
              aria-required="true"
              aria-invalid={Boolean(errors.capcutId)}
              aria-describedby={errors.capcutId ? "complete-capcut-error" : undefined}
              defaultValue={defaults.capcutId}
              {...register("capcutId")}
            />
            <FieldError id="complete-capcut-error">{errors.capcutId?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="complete-capcut-uid">
              CapCut UID <RequiredMark />
            </Label>
            <Input
              id="complete-capcut-uid"
              inputMode="numeric"
              autoComplete="off"
              placeholder="vd: 7234567890123456789"
              readOnly={Boolean(defaults.capcutUid)}
              aria-required="true"
              aria-invalid={Boolean(errors.capcutUid)}
              aria-describedby={errors.capcutUid ? "complete-capcut-uid-error" : undefined}
              {...register("capcutUid")}
            />
            <FieldError id="complete-capcut-uid-error">{errors.capcutUid?.message}</FieldError>
            <p className="mt-1.5 text-caption text-muted">
              Mở CapCut trên web, vào Hồ sơ → Cài đặt để xem UID.{" "}
              <a
                href={CAPCUT_UID_HELP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-brand-ink hover:underline"
              >
                Xem hướng dẫn
              </a>
              . Hãy điền thật chính xác vì UID dùng để ghi nhận quyền lợi của bạn.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-md border border-line bg-surface/40 p-3">
            <div>
              <p className="text-sm font-semibold text-ink">Liên hệ thêm</p>
              <p className="mt-0.5 text-caption text-muted">Không bắt buộc — có thể điền sau ở trang Tôi.</p>
            </div>
            <div>
              <Label htmlFor="complete-tiktok">Link TikTok</Label>
              <Input
                id="complete-tiktok"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="https://www.tiktok.com/@tenkenh"
                aria-invalid={Boolean(errors.tiktok)}
                aria-describedby={errors.tiktok ? "complete-tiktok-error" : undefined}
                {...register("tiktok")}
              />
              <FieldError id="complete-tiktok-error">{errors.tiktok?.message}</FieldError>
              <p className="mt-1.5 text-caption text-muted">
                Dán link hồ sơ TikTok hoặc @tenkenh. Có thể thêm nhiều kênh ở trang Tôi sau.
              </p>
            </div>
            <div>
              <Label htmlFor="complete-email">Email liên hệ</Label>
              <Input
                id="complete-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                aria-invalid={Boolean(errors.contactEmail)}
                aria-describedby={errors.contactEmail ? "complete-email-error" : undefined}
                defaultValue={defaults.contactEmail}
                {...register("contactEmail")}
              />
              <FieldError id="complete-email-error">{errors.contactEmail?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="complete-facebook">Facebook</Label>
              <Input
                id="complete-facebook"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="https://facebook.com/tenban"
                aria-invalid={Boolean(errors.facebookUrl)}
                aria-describedby={errors.facebookUrl ? "complete-facebook-error" : undefined}
                defaultValue={defaults.facebookUrl}
                {...register("facebookUrl")}
              />
              <FieldError id="complete-facebook-error">{errors.facebookUrl?.message}</FieldError>
            </div>
          </div>

          <Button type="submit" size="lg" loading={isSubmitting} className="mt-1 w-full">
            Hoàn tất hồ sơ
          </Button>
        </Fragment>
      )}
    </form>
  );
}
