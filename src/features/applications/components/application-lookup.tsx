"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ClipboardList, Eye, EyeOff, History, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { ThongtinFormSettings } from "@/lib/thongtin-config";
import { lookupApplicationAction, updateApplicationAction } from "../actions";
import {
  APPLICATION_FIELD_LABEL,
  APPLICATION_STATUS_LABEL,
  APPLICATION_STATUS_VARIANT,
  AVAILABILITY_OPTIONS,
  CAPCUT_EXPERIENCE_OPTIONS,
  SKILL_OPTIONS,
  lookupApplicationSchema,
  updateApplicationSchema,
  type LookupApplicationInput,
  type UpdateApplicationInput,
} from "../schemas";

type LookupData = Extract<Awaited<ReturnType<typeof lookupApplicationAction>>, { ok: true }>["data"];

export function ApplicationLookup({ settings }: { settings: ThongtinFormSettings }) {
  const [data, setData] = useState<LookupData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [updated, setUpdated] = useState(false);

  const lookupForm = useForm<LookupApplicationInput>({
    resolver: zodResolver(lookupApplicationSchema),
    defaultValues: { code: "", password: "" },
  });

  const updateForm = useForm<UpdateApplicationInput>({
    resolver: zodResolver(updateApplicationSchema),
    defaultValues: { code: "", password: "" },
  });

  async function onLookup(values: LookupApplicationInput) {
    setError(null);
    setUpdated(false);
    setSearching(true);
    try {
      const result = await lookupApplicationAction(values);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setData(result.data);
      updateForm.reset({
        code: result.data.code,
        password: values.password,
        fullName: result.data.fullName,
        phone: result.data.phone,
        zaloPhone: result.data.zaloPhone,
        zaloName: result.data.zaloName,
        contactEmail: result.data.contactEmail,
        department: result.data.department,
        skills: result.data.skills,
        otherSkills: result.data.otherSkills,
        capcutExperience: result.data.capcutExperience,
        availability: result.data.availability,
        reason: result.data.reason,
        introduction: result.data.introduction,
      });
    } finally {
      setSearching(false);
    }
  }

  const onUpdate = updateForm.handleSubmit(async (values) => {
    setError(null);
    const result = await updateApplicationAction({
      ...values,
      code: data?.code ?? values.code,
      password: lookupForm.getValues("password"),
    });
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) {
        updateForm.setError(name as keyof UpdateApplicationInput, { message });
      }
      setError(result.error.message);
      return;
    }
    setData((current) =>
      current
        ? { ...current, status: "UNDER_REVIEW", requestedFields: [], adminMessage: "", updatedAt: new Date() }
        : current,
    );
    setUpdated(true);
  });

  if (data) {
    const canUpdate = data.status === "NEED_MORE_INFO" && data.requestedFields.length > 0;
    return (
      <Card className="flex flex-col gap-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-sm font-semibold text-muted">{data.code}</p>
            <h2 className="mt-1 text-h3 font-semibold text-ink">{data.fullName}</h2>
            <p className="mt-1 text-sm text-body">
              Gửi lúc {formatDateTime(data.submittedAt)} · Cập nhật {formatRelative(data.updatedAt)}
            </p>
          </div>
          <Badge variant={APPLICATION_STATUS_VARIANT[data.status]}>{APPLICATION_STATUS_LABEL[data.status]}</Badge>
        </div>

        {data.status === "APPROVED" ? (
          <div className="flex flex-col items-start gap-3 rounded-md bg-success-tint px-4 py-3 text-sm text-success-ink sm:flex-row sm:items-center sm:justify-between">
            <p>Hồ sơ đã được duyệt. Bạn có thể đăng nhập bằng tên đăng nhập và mật khẩu đã đăng ký.</p>
            <Button asChild size="sm">
              <Link href="/login">Đăng nhập</Link>
            </Button>
          </div>
        ) : null}

        {updated ? (
          <div className="flex items-start gap-3 rounded-md bg-success-tint px-4 py-3 text-sm text-success-ink">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p>Đã gửi thông tin bổ sung. Ban quản trị sẽ xem xét lại hồ sơ của bạn.</p>
          </div>
        ) : null}

        {data.adminMessage ? (
          <div className="rounded-md border border-brand/20 bg-brand-tint px-4 py-3">
            <p className="text-caption font-semibold tracking-wide text-brand-ink uppercase">
              Lời nhắn từ ban quản trị
            </p>
            <p className="mt-1 text-sm whitespace-pre-line text-brand-ink">{data.adminMessage}</p>
          </div>
        ) : null}

        {canUpdate && !updated ? (
          <form
            onSubmit={onUpdate}
            noValidate
            className="flex flex-col gap-4 rounded-md border border-line bg-surface/50 p-4"
          >
            <div>
              <h3 className="text-h3 font-semibold text-ink">Bổ sung thông tin được yêu cầu</h3>
              <p className="mt-1 text-sm text-body">
                Chỉ cần cập nhật các mục bên dưới. Thông tin khác được giữ nguyên.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {data.requestedFields.includes("fullName") ? (
                <div>
                  <Label htmlFor="lookup-full-name">{APPLICATION_FIELD_LABEL.fullName}</Label>
                  <Input
                    id="lookup-full-name"
                    aria-invalid={Boolean(updateForm.formState.errors.fullName)}
                    {...updateForm.register("fullName")}
                  />
                  <FieldError>{updateForm.formState.errors.fullName?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("phone") ? (
                <div>
                  <Label htmlFor="lookup-phone">{APPLICATION_FIELD_LABEL.phone}</Label>
                  <Input
                    id="lookup-phone"
                    type="tel"
                    inputMode="tel"
                    aria-invalid={Boolean(updateForm.formState.errors.phone)}
                    {...updateForm.register("phone")}
                  />
                  <FieldError>{updateForm.formState.errors.phone?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("zaloPhone") ? (
                <div>
                  <Label htmlFor="lookup-zalo-phone">{APPLICATION_FIELD_LABEL.zaloPhone}</Label>
                  <Input
                    id="lookup-zalo-phone"
                    type="tel"
                    inputMode="tel"
                    aria-invalid={Boolean(updateForm.formState.errors.zaloPhone)}
                    {...updateForm.register("zaloPhone")}
                  />
                  <FieldError>{updateForm.formState.errors.zaloPhone?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("zaloName") ? (
                <div>
                  <Label htmlFor="lookup-zalo-name">{APPLICATION_FIELD_LABEL.zaloName}</Label>
                  <Input
                    id="lookup-zalo-name"
                    aria-invalid={Boolean(updateForm.formState.errors.zaloName)}
                    {...updateForm.register("zaloName")}
                  />
                  <FieldError>{updateForm.formState.errors.zaloName?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("contactEmail") ? (
                <div>
                  <Label htmlFor="lookup-email">{APPLICATION_FIELD_LABEL.contactEmail}</Label>
                  <Input
                    id="lookup-email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    aria-invalid={Boolean(updateForm.formState.errors.contactEmail)}
                    {...updateForm.register("contactEmail")}
                  />
                  <FieldError>{updateForm.formState.errors.contactEmail?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("department") ? (
                <div>
                  <Label htmlFor="lookup-department">{APPLICATION_FIELD_LABEL.department}</Label>
                  <Select id="lookup-department" {...updateForm.register("department")}>
                    {settings.departments.map((department) => (
                      <option key={department} value={department}>
                        {department}
                      </option>
                    ))}
                  </Select>
                  <FieldError>{updateForm.formState.errors.department?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("capcutExperience") ? (
                <div>
                  <Label htmlFor="lookup-experience">{APPLICATION_FIELD_LABEL.capcutExperience}</Label>
                  <Select id="lookup-experience" {...updateForm.register("capcutExperience")}>
                    {CAPCUT_EXPERIENCE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                  <FieldError>{updateForm.formState.errors.capcutExperience?.message}</FieldError>
                </div>
              ) : null}
              {data.requestedFields.includes("availability") ? (
                <div>
                  <Label htmlFor="lookup-availability">{APPLICATION_FIELD_LABEL.availability}</Label>
                  <Select id="lookup-availability" {...updateForm.register("availability")}>
                    {AVAILABILITY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                  <FieldError>{updateForm.formState.errors.availability?.message}</FieldError>
                </div>
              ) : null}
            </div>

            {data.requestedFields.includes("skills") ? (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-ink">{APPLICATION_FIELD_LABEL.skills}</legend>
                <Controller
                  control={updateForm.control}
                  name="skills"
                  render={({ field }) => (
                    <div className="flex flex-wrap gap-2">
                      {SKILL_OPTIONS.map((skill) => {
                        const checked = (field.value ?? []).includes(skill);
                        return (
                          <label
                            key={skill}
                            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-sm ${
                              checked ? "border-brand bg-brand-tint text-brand-ink" : "border-line bg-card text-body"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="size-4 accent-[var(--color-brand-strong)]"
                              checked={checked}
                              onChange={() =>
                                field.onChange(
                                  checked
                                    ? (field.value ?? []).filter((item) => item !== skill)
                                    : [...(field.value ?? []), skill],
                                )
                              }
                            />
                            {skill}
                          </label>
                        );
                      })}
                    </div>
                  )}
                />
              </fieldset>
            ) : null}

            {data.requestedFields.includes("otherSkills") ? (
              <div>
                <Label htmlFor="lookup-other-skills">{APPLICATION_FIELD_LABEL.otherSkills}</Label>
                <Input id="lookup-other-skills" {...updateForm.register("otherSkills")} />
                <FieldError>{updateForm.formState.errors.otherSkills?.message}</FieldError>
              </div>
            ) : null}
            {data.requestedFields.includes("reason") ? (
              <div>
                <Label htmlFor="lookup-reason">{APPLICATION_FIELD_LABEL.reason}</Label>
                <Textarea
                  id="lookup-reason"
                  rows={4}
                  aria-invalid={Boolean(updateForm.formState.errors.reason)}
                  {...updateForm.register("reason")}
                />
                <FieldError>{updateForm.formState.errors.reason?.message}</FieldError>
              </div>
            ) : null}
            {data.requestedFields.includes("introduction") ? (
              <div>
                <Label htmlFor="lookup-introduction">{APPLICATION_FIELD_LABEL.introduction}</Label>
                <Textarea
                  id="lookup-introduction"
                  rows={3}
                  aria-invalid={Boolean(updateForm.formState.errors.introduction)}
                  {...updateForm.register("introduction")}
                />
                <FieldError>{updateForm.formState.errors.introduction?.message}</FieldError>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" loading={updateForm.formState.isSubmitting} className="w-full">
              Gửi thông tin bổ sung
            </Button>
          </form>
        ) : null}

        <div>
          <h3 className="text-sm font-semibold text-ink">Thông tin đã gửi</h3>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Tên đăng nhập</dt>
              <dd className="font-medium text-ink">@{data.username}</dd>
            </div>
            <div>
              <dt className="text-muted">Nhóm / bộ phận</dt>
              <dd className="font-medium text-ink">{data.department}</dd>
            </div>
            <div>
              <dt className="text-muted">Số điện thoại</dt>
              <dd className="font-medium text-ink">{data.phone}</dd>
            </div>
            <div>
              <dt className="text-muted">Zalo</dt>
              <dd className="font-medium text-ink">
                {data.zaloName} · {data.zaloPhone}
              </dd>
            </div>
            {data.contactEmail ? (
              <div className="sm:col-span-2">
                <dt className="text-muted">Email liên hệ</dt>
                <dd className="font-medium text-ink">{data.contactEmail}</dd>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <dt className="text-muted">Kỹ năng</dt>
              <dd className="font-medium text-ink">
                {data.skills.length > 0 ? data.skills.join(" · ") : "Chưa chọn"}
                {data.otherSkills ? ` · ${data.otherSkills}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Kinh nghiệm CapCut</dt>
              <dd className="font-medium text-ink">{data.capcutExperience}</dd>
            </div>
            <div>
              <dt className="text-muted">Thời gian tham gia</dt>
              <dd className="font-medium text-ink">{data.availability}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">Lý do tham gia</dt>
              <dd className="mt-1 whitespace-pre-line text-body">{data.reason}</dd>
            </div>
            {data.introduction ? (
              <div className="sm:col-span-2">
                <dt className="text-muted">Giới thiệu bản thân</dt>
                <dd className="mt-1 whitespace-pre-line text-body">{data.introduction}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <History className="size-4" aria-hidden />
            Lịch sử hồ sơ
          </h3>
          <ol className="mt-3 flex flex-col gap-3 border-l border-line pl-4">
            {data.events.map((event) => (
              <li key={event.id} className="relative text-sm">
                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand" aria-hidden />
                <p className="font-medium text-ink">{APPLICATION_STATUS_LABEL[event.toStatus]}</p>
                {event.message ? <p className="mt-0.5 whitespace-pre-line text-body">{event.message}</p> : null}
                <p className="mt-0.5 text-caption text-muted">{formatDateTime(event.createdAt)}</p>
              </li>
            ))}
          </ol>
        </div>

        <Button
          type="button"
          variant="secondary"
          className="w-full sm:w-auto"
          onClick={() => {
            setData(null);
            setError(null);
            setUpdated(false);
            lookupForm.reset();
          }}
        >
          Tra cứu hồ sơ khác
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-ink">
          <Search className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-h3 font-semibold text-ink">Tra cứu hồ sơ</h2>
          <p className="mt-0.5 text-sm text-body">
            Nhập mã hồ sơ và mật khẩu đã đặt khi gửi để xem trạng thái, lời nhắn và bổ sung thông tin.
          </p>
        </div>
      </div>

      <form onSubmit={lookupForm.handleSubmit(onLookup)} noValidate className="mt-5 flex flex-col gap-4">
        <div>
          <Label htmlFor="lookup-code">Mã hồ sơ</Label>
          <Input
            id="lookup-code"
            autoCapitalize="characters"
            autoCorrect="off"
            placeholder="HS-261211-ABC123"
            className="font-mono uppercase"
            aria-invalid={Boolean(lookupForm.formState.errors.code)}
            {...lookupForm.register("code")}
          />
          <FieldError>{lookupForm.formState.errors.code?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="lookup-password">Mật khẩu</Label>
          <div className="relative">
            <Input
              id="lookup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="pr-12"
              aria-invalid={Boolean(lookupForm.formState.errors.password)}
              {...lookupForm.register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute top-0 right-0 flex size-12 items-center justify-center text-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </div>
          <FieldError>{lookupForm.formState.errors.password?.message}</FieldError>
        </div>
        {error ? (
          <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
            {error}
          </p>
        ) : null}
        <Button type="submit" loading={searching} className="w-full">
          <ClipboardList aria-hidden />
          Xem hồ sơ
        </Button>
        <p className="flex items-start gap-2 text-caption text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          Mã hồ sơ chỉ dùng để tra cứu, không phải tài khoản đăng nhập. Tài khoản chỉ hoạt động sau khi hồ sơ được
          duyệt.
        </p>
      </form>
    </Card>
  );
}
