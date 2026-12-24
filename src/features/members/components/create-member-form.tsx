"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { CredentialsPanel } from "@/components/credentials-panel";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { CREATOR_REGIONS, REGION_LABELS } from "@/lib/creator-fields";
import { createMember } from "../actions";
import { createMemberSchema, type CreateMemberInput } from "../schemas";

type Created = { username: string; tempPassword: string };

export function CreateMemberForm({ isOwner, onDone }: { isOwner: boolean; onDone?: () => void }) {
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<Created | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateMemberInput>({
    resolver: zodResolver(createMemberSchema),
    defaultValues: { role: "member" },
  });

  if (created) {
    return (
      <div className="flex flex-col gap-4">
        <CredentialsPanel username={created.username} tempPassword={created.tempPassword} />
        <Button
          variant="secondary"
          size="lg"
          className="w-full"
          onClick={() => {
            setCreated(null);
            reset({ role: "member" });
          }}
        >
          Tạo tài khoản khác
        </Button>
        {onDone ? (
          <Button size="lg" className="w-full" onClick={onDone}>
            Xong
          </Button>
        ) : null}
      </div>
    );
  }

  const onSubmit = handleSubmit(async (values) => {
    const result = await createMember(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) {
        setError(name as keyof CreateMemberInput, { message });
      }
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Đã tạo tài khoản.");
    setCreated({ username: result.data.username, tempPassword: result.data.tempPassword });
    await queryClient.invalidateQueries({ queryKey: ["members"] });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="name">Họ tên (không bắt buộc)</Label>
        <Input
          id="name"
          placeholder="Để trống, thành viên tự điền sau"
          aria-invalid={Boolean(errors.name)}
          aria-describedby="name-error"
          {...register("name")}
        />
        <FieldError id="name-error">{errors.name?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="username">Tên đăng nhập</Label>
        <Input
          id="username"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="vd: minhanh"
          aria-invalid={Boolean(errors.username)}
          aria-describedby="username-error"
          {...register("username")}
        />
        <FieldError id="username-error">{errors.username?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="phone">Số điện thoại (không bắt buộc)</Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          aria-invalid={Boolean(errors.phone)}
          aria-describedby="phone-error"
          {...register("phone")}
        />
        <FieldError id="phone-error">{errors.phone?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="contact-email">Email liên hệ (không bắt buộc)</Label>
        <Input
          id="contact-email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={Boolean(errors.contactEmail)}
          aria-describedby="contact-email-error"
          {...register("contactEmail")}
        />
        <FieldError id="contact-email-error">{errors.contactEmail?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="facebook-url">Facebook (không bắt buộc)</Label>
        <Input
          id="facebook-url"
          type="url"
          inputMode="url"
          placeholder="https://facebook.com/tenban"
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={Boolean(errors.facebookUrl)}
          aria-describedby="facebook-url-error"
          {...register("facebookUrl")}
        />
        <FieldError id="facebook-url-error">{errors.facebookUrl?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="capcut-id">CapCut ID (không bắt buộc)</Label>
        <Input
          id="capcut-id"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="vd: quangphuc.capcut"
          aria-invalid={Boolean(errors.capcutId)}
          aria-describedby="capcut-id-error"
          {...register("capcutId")}
        />
        <FieldError id="capcut-id-error">{errors.capcutId?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="capcut-uid">CapCut UID (không bắt buộc)</Label>
        <Input
          id="capcut-uid"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Dãy số UID của tài khoản CapCut"
          aria-invalid={Boolean(errors.capcutUid)}
          aria-describedby={errors.capcutUid ? "capcut-uid-error" : undefined}
          {...register("capcutUid")}
        />
        <FieldError id="capcut-uid-error">{errors.capcutUid?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="birth-date">Ngày sinh (không bắt buộc)</Label>
        <Input
          id="birth-date"
          type="date"
          min="1900-01-01"
          aria-invalid={Boolean(errors.birthDate)}
          aria-describedby={errors.birthDate ? "birth-date-error" : undefined}
          {...register("birthDate")}
        />
        <FieldError id="birth-date-error">{errors.birthDate?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="region">Khu vực (không bắt buộc)</Label>
        <Select
          id="region"
          aria-invalid={Boolean(errors.region)}
          aria-describedby={errors.region ? "region-error" : undefined}
          {...register("region")}
        >
          <option value="">Chưa chọn</option>
          {CREATOR_REGIONS.map((region) => (
            <option key={region} value={region}>
              {REGION_LABELS[region]}
            </option>
          ))}
        </Select>
        <FieldError id="region-error">{errors.region?.message}</FieldError>
      </div>
      {isOwner ? (
        <div>
          <Label htmlFor="role">Vai trò</Label>
          <Select id="role" {...register("role")}>
            <option value="member">Thành viên</option>
            <option value="admin">Quản trị viên</option>
          </Select>
        </div>
      ) : null}
      <Button type="submit" size="lg" loading={isSubmitting} className="mt-2 w-full">
        Tạo tài khoản
      </Button>
    </form>
  );
}
