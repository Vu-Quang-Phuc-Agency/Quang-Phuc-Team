"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, Send, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { ThongtinFormSettings } from "@/lib/thongtin-config";
import { submitApplicationAction } from "../actions";
import {
  APPLICATION_STATUS_LABEL,
  AVAILABILITY_OPTIONS,
  CAPCUT_EXPERIENCE_OPTIONS,
  SKILL_OPTIONS,
  createApplicationSchema,
  type CreateApplicationInput,
} from "../schemas";

type Submitted = { code: string };

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line-soft pt-6 first:border-0 first:pt-0">
      <div>
        <h2 className="text-h3 font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-sm text-body">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function PublicRegistrationForm({ settings }: { settings: ThongtinFormSettings }) {
  const [success, setSuccess] = useState<Submitted | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [zaloTouched, setZaloTouched] = useState(false);
  const successRef = useRef<HTMLDivElement>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateApplicationInput>({
    resolver: zodResolver(createApplicationSchema),
    defaultValues: {
      username: "",
      password: "",
      confirmPassword: "",
      fullName: "",
      phone: "",
      zaloPhone: "",
      zaloName: "",
      contactEmail: "",
      department: settings.departments[0] ?? "",
      skills: [],
      otherSkills: "",
      capcutExperience: "",
      availability: "",
      reason: "",
      introduction: "",
      confirmed: false,
      agreed: false,
      website: "",
    },
  });

  useEffect(() => {
    if (success) successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [success]);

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
          <div className="rounded-md bg-brand-tint px-4 py-3 text-sm text-brand-ink">
            Hãy lưu mã hồ sơ và mật khẩu bạn vừa đặt. Bạn cần cả hai để tra cứu kết quả và bổ sung thông tin khi được
            yêu cầu.
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
              <a href="#tra-cuu">Tra cứu hồ sơ</a>
            </Button>
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/login">Đến trang đăng nhập</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const onSubmit = handleSubmit(async (values) => {
    setGeneralError(null);
    const result = await submitApplicationAction(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) {
        if (name === "_" || name === "website") continue;
        setError(name as keyof CreateApplicationInput, { message });
      }
      setGeneralError(result.error.message);
      return;
    }
    setSuccess({ code: result.data.code });
  });

  return (
    <Card className="p-5 sm:p-7">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <div className="flex items-start gap-3 rounded-md bg-brand-tint px-4 py-3 text-sm text-brand-ink">
          <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            Agency không bao giờ yêu cầu mật khẩu CapCut hay mã xác thực. Chỉ nhập mật khẩu bạn muốn dùng cho tài khoản
            này.
          </p>
        </div>

        {generalError ? (
          <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
            {generalError}
          </p>
        ) : null}

        <Section title="Tài khoản" description="Tên đăng nhập và mật khẩu dùng để đăng nhập sau khi hồ sơ được duyệt.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="reg-username">Tên đăng nhập</Label>
              <Input
                id="reg-username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="vd: minhanh"
                aria-invalid={Boolean(errors.username)}
                aria-describedby="reg-username-error"
                {...register("username")}
              />
              <FieldError id="reg-username-error">{errors.username?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="reg-password">Mật khẩu</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="pr-12"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby="reg-password-error"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute top-0 right-0 flex size-12 items-center justify-center rounded-r-sm text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                </button>
              </div>
              <FieldError id="reg-password-error">{errors.password?.message}</FieldError>
              <p className="mt-1 text-caption text-muted">Tối thiểu 8 ký tự, có chữ cái và chữ số.</p>
            </div>
          </div>
          <div>
            <Label htmlFor="reg-confirm-password">Nhập lại mật khẩu</Label>
            <Input
              id="reg-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby="reg-confirm-password-error"
              {...register("confirmPassword")}
            />
            <FieldError id="reg-confirm-password-error">{errors.confirmPassword?.message}</FieldError>
          </div>
        </Section>

        <Section
          title="Thông tin liên hệ"
          description="Ban quản trị dùng thông tin này để xác minh và trao đổi khi cần."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="reg-full-name">Họ và tên</Label>
              <Input
                id="reg-full-name"
                autoComplete="name"
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby="reg-full-name-error"
                {...register("fullName")}
              />
              <FieldError id="reg-full-name-error">{errors.fullName?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="reg-phone">Số điện thoại</Label>
              <Input
                id="reg-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby="reg-phone-error"
                {...register("phone", {
                  onChange: (event: ChangeEvent<HTMLInputElement>) => {
                    if (!zaloTouched) setValue("zaloPhone", event.target.value, { shouldValidate: false });
                  },
                })}
              />
              <FieldError id="reg-phone-error">{errors.phone?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="reg-zalo-phone">Số Zalo</Label>
              <Input
                id="reg-zalo-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.zaloPhone)}
                aria-describedby="reg-zalo-phone-error"
                {...register("zaloPhone", { onChange: () => setZaloTouched(true) })}
              />
              <FieldError id="reg-zalo-phone-error">{errors.zaloPhone?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="reg-zalo-name">Tên Zalo</Label>
              <Input
                id="reg-zalo-name"
                autoComplete="nickname"
                aria-invalid={Boolean(errors.zaloName)}
                aria-describedby="reg-zalo-name-error"
                {...register("zaloName")}
              />
              <FieldError id="reg-zalo-name-error">{errors.zaloName?.message}</FieldError>
            </div>
            {settings.optionalFields.email ? (
              <div className="sm:col-span-2">
                <Label htmlFor="reg-email">Email liên hệ (không bắt buộc)</Label>
                <Input
                  id="reg-email"
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  aria-invalid={Boolean(errors.contactEmail)}
                  aria-describedby="reg-email-error"
                  {...register("contactEmail")}
                />
                <FieldError id="reg-email-error">{errors.contactEmail?.message}</FieldError>
              </div>
            ) : null}
          </div>
        </Section>

        <Section
          title="Thông tin tham gia"
          description="Chọn nhóm phù hợp và cho ban quản trị biết bạn có thể hỗ trợ gì."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="reg-department">Nhóm / bộ phận mong muốn</Label>
              <Select
                id="reg-department"
                aria-invalid={Boolean(errors.department)}
                aria-describedby="reg-department-error"
                {...register("department")}
              >
                {settings.departments.map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </Select>
              <FieldError id="reg-department-error">{errors.department?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="reg-experience">Kinh nghiệm CapCut</Label>
              <Select
                id="reg-experience"
                aria-invalid={Boolean(errors.capcutExperience)}
                aria-describedby="reg-experience-error"
                {...register("capcutExperience")}
              >
                <option value="">Chọn mức kinh nghiệm</option>
                {CAPCUT_EXPERIENCE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
              <FieldError id="reg-experience-error">{errors.capcutExperience?.message}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="reg-availability">Thời gian có thể tham gia</Label>
              <Select
                id="reg-availability"
                aria-invalid={Boolean(errors.availability)}
                aria-describedby="reg-availability-error"
                {...register("availability")}
              >
                <option value="">Chọn thời gian</option>
                {AVAILABILITY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
              <FieldError id="reg-availability-error">{errors.availability?.message}</FieldError>
            </div>
          </div>

          <fieldset>
            <legend className="mb-3 text-sm font-semibold text-ink">Kỹ năng hiện có (có thể chọn nhiều)</legend>
            <Controller
              control={control}
              name="skills"
              render={({ field }) => (
                <div className="flex flex-wrap gap-2">
                  {SKILL_OPTIONS.map((skill) => {
                    const checked = (field.value ?? []).includes(skill);
                    return (
                      <label
                        key={skill}
                        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
                          checked ? "border-brand bg-brand-tint text-brand-ink" : "border-line bg-card text-body"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--color-brand-strong)]"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? (field.value ?? []).filter((item) => item !== skill)
                              : [...(field.value ?? []), skill];
                            field.onChange(next);
                          }}
                        />
                        {skill}
                      </label>
                    );
                  })}
                </div>
              )}
            />
          </fieldset>

          {settings.optionalFields.otherSkills ? (
            <div>
              <Label htmlFor="reg-other-skills">Kỹ năng khác (không bắt buộc)</Label>
              <Input
                id="reg-other-skills"
                placeholder="vd: Motion graphic, chụp ảnh sản phẩm…"
                aria-invalid={Boolean(errors.otherSkills)}
                aria-describedby="reg-other-skills-error"
                {...register("otherSkills")}
              />
              <FieldError id="reg-other-skills-error">{errors.otherSkills?.message}</FieldError>
            </div>
          ) : null}

          <div>
            <Label htmlFor="reg-reason">Vì sao bạn muốn tham gia?</Label>
            <Textarea
              id="reg-reason"
              rows={4}
              placeholder="Chia sẻ mục tiêu, điều bạn muốn học và cách bạn có thể đóng góp…"
              aria-invalid={Boolean(errors.reason)}
              aria-describedby="reg-reason-error"
              {...register("reason")}
            />
            <FieldError id="reg-reason-error">{errors.reason?.message}</FieldError>
          </div>

          {settings.optionalFields.introduction ? (
            <div>
              <Label htmlFor="reg-introduction">Giới thiệu bản thân (không bắt buộc)</Label>
              <Textarea
                id="reg-introduction"
                rows={3}
                placeholder="Kinh nghiệm, sản phẩm đã làm hoặc link portfolio…"
                aria-invalid={Boolean(errors.introduction)}
                aria-describedby="reg-introduction-error"
                {...register("introduction")}
              />
              <FieldError id="reg-introduction-error">{errors.introduction?.message}</FieldError>
            </div>
          ) : null}
        </Section>

        <div className="flex flex-col gap-3 border-t border-line-soft pt-5">
          <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--color-brand-strong)]"
              {...register("confirmed")}
            />
            <span>Tôi xác nhận các thông tin trên là chính xác và chịu trách nhiệm về nội dung đã gửi.</span>
          </label>
          <FieldError>{errors.confirmed?.message}</FieldError>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-body">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--color-brand-strong)]"
              {...register("agreed")}
            />
            <span>
              Tôi đồng ý để ban quản trị Agency Quang Phúc xử lý thông tin này cho mục đích xét duyệt thành viên.
            </span>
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

        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          {isSubmitting ? null : <UserPlus aria-hidden />}
          {isSubmitting ? "Đang gửi hồ sơ…" : "Gửi hồ sơ tham gia"}
        </Button>
        <p className="text-center text-caption text-muted">
          <Send className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
          Hồ sơ được xem xét thủ công. Kết quả sẽ hiển thị khi bạn tra cứu mã hồ sơ.
        </p>
      </form>
    </Card>
  );
}
