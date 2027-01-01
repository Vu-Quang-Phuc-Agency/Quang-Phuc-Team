"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { saveServiceRecordAction } from "../actions";
import { serviceRecordSchema, type ServiceRecordInput } from "../schemas";

const FIELDS: { name: keyof ServiceRecordInput; label: string; type?: string; placeholder?: string }[] = [
  { name: "name", label: "Tên dịch vụ", placeholder: "vd: VPS vpssieutoc" },
  { name: "purpose", label: "Dùng làm gì", placeholder: "vd: Máy chủ chạy web" },
  { name: "expiresAt", label: "Ngày hết hạn", type: "date" },
  { name: "renewUrl", label: "Link gia hạn", type: "url", placeholder: "https://" },
];

/** Add or edit one hand-tracked service. Mount with a `key` so each opening starts from `initial`. */
export function ServiceSheet({
  id,
  initial,
  onClose,
  onSaved,
}: {
  id: string | null;
  initial: ServiceRecordInput;
  onClose: () => void;
  onSaved: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ServiceRecordInput>({ resolver: zodResolver(serviceRecordSchema), defaultValues: initial });

  const save = handleSubmit(async (record) => {
    const result = await saveServiceRecordAction({ id, record });
    if (!result.ok) {
      setError("root", { message: result.error.message });
      return;
    }
    toast.success(id ? "Đã lưu thay đổi." : "Đã thêm dịch vụ.");
    onSaved();
    onClose();
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => (open || isSubmitting ? null : onClose())}
      title={id ? "Sửa dịch vụ" : "Thêm dịch vụ"}
      description="Nhập ngày hết hạn để web cảnh báo trước."
    >
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        {FIELDS.map((field) => (
          <div key={field.name}>
            <Label htmlFor={`service-${field.name}`}>{field.label}</Label>
            <Input
              id={`service-${field.name}`}
              type={field.type}
              placeholder={field.placeholder}
              aria-invalid={errors[field.name] ? true : undefined}
              aria-describedby={errors[field.name] ? `service-${field.name}-error` : undefined}
              {...register(field.name)}
            />
            <FieldError id={`service-${field.name}-error`}>{errors[field.name]?.message}</FieldError>
          </div>
        ))}
        <div>
          <Label htmlFor="service-note">Ghi chú (không ghi mật khẩu ở đây)</Label>
          <Textarea id="service-note" rows={3} {...register("note")} />
          <FieldError>{errors.note?.message}</FieldError>
        </div>
        <FieldError>{errors.root?.message}</FieldError>
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Lưu
        </Button>
      </form>
    </Sheet>
  );
}
