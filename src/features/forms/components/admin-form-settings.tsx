"use client";
import { ExternalLink, Save, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toaster";
import {
  DEFAULT_DEPARTMENTS,
  MODE_LABELS,
  OPTIONAL_FIELD_LABELS,
  type ThongtinFormSettings,
  type ThongtinMode,
  type ThongtinOptionalField,
} from "@/lib/thongtin-config";
import { updateFormSettingsAction } from "../actions";

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-line bg-card px-4 py-3">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-caption text-body">{description}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand-strong)]"
      />
    </label>
  );
}

export function AdminFormSettings({ initial }: { initial: ThongtinFormSettings }) {
  const [form, setForm] = useState(initial);
  const [departmentsText, setDepartmentsText] = useState(initial.departments.join("\n"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedDepartments = useMemo(
    () => [
      ...new Set(
        departmentsText
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ],
    [departmentsText],
  );

  function update<K extends keyof ThongtinFormSettings>(key: K, value: ThongtinFormSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleOptional(field: ThongtinOptionalField, value: boolean) {
    setForm((current) => ({ ...current, optionalFields: { ...current.optionalFields, [field]: value } }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const result = await updateFormSettingsAction({
        mode: form.mode,
        registrationEnabled: form.registrationEnabled,
        feedbackEnabled: form.feedbackEnabled,
        registrationIntro: form.registrationIntro,
        registrationSuccessMessage: form.registrationSuccessMessage,
        feedbackIntro: form.feedbackIntro,
        feedbackSuccessMessage: form.feedbackSuccessMessage,
        departments: parsedDepartments,
        optionalFields: form.optionalFields,
      });
      if (!result.ok) {
        setError(
          result.error.fields ? (Object.values(result.error.fields)[0] ?? result.error.message) : result.error.message,
        );
        return;
      }
      toast.success("Đã lưu cấu hình biểu mẫu.");
    } catch {
      setError("Không lưu được cấu hình. Hãy thử lại.");
    } finally {
      setSaving(false);
    }
  }

  const dirtyPreview = parsedDepartments.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Biểu mẫu /thongtin"
        description="Chuyển chế độ đăng ký hoặc góp ý và tuỳ chỉnh nội dung công khai. Dữ liệu đã gửi luôn được giữ nguyên."
        action={
          <Button asChild variant="secondary" size="sm">
            <a href="/thongtin" target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              Mở trang
            </a>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-card px-4 py-3">
        <SlidersHorizontal className="size-4 text-brand-ink" aria-hidden />
        <p className="text-sm text-body">
          Chế độ đang chọn: <strong className="text-ink">{MODE_LABELS[form.mode]}</strong>
        </p>
        <Badge variant={form.mode === "registration" ? "brand" : "neutral"} className="ml-auto">
          {form.mode === "registration" ? "Form đăng ký" : "Form góp ý"}
        </Badge>
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Chế độ hiển thị</h2>
          <p className="mt-1 text-sm text-body">Trang /thongtin chỉ hiển thị một biểu mẫu chính tại mỗi thời điểm.</p>
        </div>
        <SegmentedControl<ThongtinMode>
          label="Chế độ biểu mẫu"
          value={form.mode}
          onChange={(mode) => update("mode", mode)}
          options={[
            { value: "registration", label: "Đăng ký thành viên" },
            { value: "feedback", label: "Góp ý" },
          ]}
        />
        <Toggle
          checked={form.registrationEnabled}
          onChange={(value) => update("registrationEnabled", value)}
          label="Nhận hồ sơ đăng ký"
          description="Tắt để tạm đóng nhận hồ sơ mới. Hồ sơ đã gửi vẫn tra cứu được."
        />
        <Toggle
          checked={form.feedbackEnabled}
          onChange={(value) => update("feedbackEnabled", value)}
          label="Nhận góp ý"
          description="Tắt để tạm đóng biểu mẫu góp ý và tải tệp đính kèm."
        />
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Lời giới thiệu</h2>
          <p className="mt-1 text-sm text-body">Hiển thị ngay dưới tiêu đề trang /thongtin.</p>
        </div>
        <div>
          <Label htmlFor="registration-intro">Giới thiệu chế độ đăng ký</Label>
          <Textarea
            id="registration-intro"
            rows={3}
            value={form.registrationIntro}
            maxLength={2_000}
            onChange={(event) => update("registrationIntro", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="feedback-intro">Giới thiệu chế độ góp ý</Label>
          <Textarea
            id="feedback-intro"
            rows={3}
            value={form.feedbackIntro}
            maxLength={2_000}
            onChange={(event) => update("feedbackIntro", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="registration-success">Thông báo sau khi gửi hồ sơ</Label>
          <Textarea
            id="registration-success"
            rows={2}
            value={form.registrationSuccessMessage}
            maxLength={1_000}
            onChange={(event) => update("registrationSuccessMessage", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="feedback-success">Thông báo sau khi gửi góp ý</Label>
          <Textarea
            id="feedback-success"
            rows={2}
            value={form.feedbackSuccessMessage}
            maxLength={1_000}
            onChange={(event) => update("feedbackSuccessMessage", event.target.value)}
          />
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Nhóm / bộ phận</h2>
          <p className="mt-1 text-sm text-body">Mỗi dòng là một lựa chọn trong biểu mẫu đăng ký.</p>
        </div>
        <Textarea
          id="departments"
          rows={6}
          value={departmentsText}
          onChange={(event) => setDepartmentsText(event.target.value)}
          aria-describedby="departments-hint"
        />
        <p id="departments-hint" className="text-caption text-muted">
          {parsedDepartments.length} nhóm hợp lệ · tối đa 30 nhóm.{" "}
          {dirtyPreview ? "Cần ít nhất một nhóm để lưu." : `Mặc định: ${DEFAULT_DEPARTMENTS.join(", ")}.`}
        </p>
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Trường không bắt buộc</h2>
          <p className="mt-1 text-sm text-body">Bật hoặc tắt các trường bổ sung trong biểu mẫu đăng ký.</p>
        </div>
        {(Object.keys(OPTIONAL_FIELD_LABELS) as ThongtinOptionalField[]).map((field) => (
          <Toggle
            key={field}
            checked={form.optionalFields[field]}
            onChange={(value) => toggleOptional(field, value)}
            label={OPTIONAL_FIELD_LABELS[field]}
            description={
              field === "email"
                ? "Cho phép người đăng ký để lại email liên hệ."
                : field === "otherSkills"
                  ? "Cho phép mô tả kỹ năng ngoài danh sách."
                  : "Cho phép thêm phần giới thiệu/portfolio."
            }
          />
        ))}
      </Card>

      {error ? (
        <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      <div className="sticky bottom-4 z-10">
        <Button type="button" size="lg" className="w-full shadow-float" loading={saving} onClick={save}>
          <Save aria-hidden />
          Lưu cấu hình biểu mẫu
        </Button>
      </div>

      <p className="text-caption text-muted">
        Chuyển chế độ chỉ thay đổi biểu mẫu hiển thị tại /thongtin. Toàn bộ hồ sơ và góp ý đã gửi vẫn được giữ nguyên.
      </p>
    </div>
  );
}
