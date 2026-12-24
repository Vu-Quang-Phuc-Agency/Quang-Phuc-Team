"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { CREATOR_REGIONS, REGION_LABELS, type CreatorRegion } from "@/lib/creator-fields";
import { toDateInputValue } from "@/lib/format";
import { updateMember } from "../actions";
import { updateMemberSchema, type UpdateMemberInput } from "../schemas";

type Member = {
  id: string;
  name: string;
  phone: string | null;
  contactEmail: string | null;
  facebookUrl: string | null;
  capcutId: string | null;
  capcutUid: string | null;
  birthDate: string | null;
  region: CreatorRegion | null;
  joinedAt: Date | string;
  status: "active" | "paused" | "left";
  role: "owner" | "admin" | "member";
  adminNote: string | null;
};

/** Admin edits a member. Status and role are hidden when not allowed (server re-checks anyway). */
export function EditMemberForm({
  member,
  canChangeRole,
  canChangeStatus,
  onDone,
}: {
  member: Member;
  canChangeRole: boolean;
  canChangeStatus: boolean;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateMemberInput>({
    resolver: zodResolver(updateMemberSchema),
    defaultValues: {
      id: member.id,
      name: member.name,
      phone: member.phone ?? "",
      contactEmail: member.contactEmail ?? "",
      facebookUrl: member.facebookUrl ?? "",
      capcutId: member.capcutId ?? "",
      capcutUid: member.capcutUid ?? "",
      birthDate: member.birthDate ?? "",
      region: member.region ?? "",
      joinedAt: toDateInputValue(member.joinedAt),
      status: member.status,
      role: member.role === "admin" ? "admin" : "member",
      adminNote: member.adminNote ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await updateMember(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) {
        setError(name as keyof UpdateMemberInput, { message });
      }
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Đã lưu thay đổi.");
    await queryClient.invalidateQueries({ queryKey: ["member", member.id] });
    await queryClient.invalidateQueries({ queryKey: ["members"] });
    onDone();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <input type="hidden" {...register("id")} />
      <div>
        <Label htmlFor="edit-name">Họ tên</Label>
        <Input
          id="edit-name"
          aria-invalid={Boolean(errors.name)}
          {...register("name")}
          aria-describedby={errors.name ? "edit-name-error" : undefined}
        />
        <FieldError id="edit-name-error">{errors.name?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-phone">Số điện thoại</Label>
        <Input
          id="edit-phone"
          type="tel"
          inputMode="tel"
          aria-invalid={Boolean(errors.phone)}
          {...register("phone")}
          aria-describedby={errors.phone ? "edit-phone-error" : undefined}
        />
        <FieldError id="edit-phone-error">{errors.phone?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-contact-email">Email liên hệ</Label>
        <Input
          id="edit-contact-email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={Boolean(errors.contactEmail)}
          {...register("contactEmail")}
          aria-describedby={errors.contactEmail ? "edit-contact-email-error" : undefined}
        />
        <FieldError id="edit-contact-email-error">{errors.contactEmail?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-facebook-url">Facebook</Label>
        <Input
          id="edit-facebook-url"
          type="url"
          inputMode="url"
          placeholder="https://facebook.com/tenban"
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={Boolean(errors.facebookUrl)}
          {...register("facebookUrl")}
          aria-describedby={errors.facebookUrl ? "edit-facebook-url-error" : undefined}
        />
        <FieldError id="edit-facebook-url-error">{errors.facebookUrl?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-capcut-id">CapCut ID</Label>
        <Input
          id="edit-capcut-id"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="vd: quangphuc.capcut"
          aria-invalid={Boolean(errors.capcutId)}
          {...register("capcutId")}
          aria-describedby={errors.capcutId ? "edit-capcut-id-error" : undefined}
        />
        <FieldError id="edit-capcut-id-error">{errors.capcutId?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-capcut-uid">CapCut UID</Label>
        <Input
          id="edit-capcut-uid"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Dãy số UID của tài khoản CapCut"
          aria-invalid={Boolean(errors.capcutUid)}
          aria-describedby={errors.capcutUid ? "edit-capcut-uid-error" : undefined}
          {...register("capcutUid")}
        />
        <FieldError id="edit-capcut-uid-error">{errors.capcutUid?.message}</FieldError>
        <p className="mt-1.5 text-caption text-muted">Dùng để ghi nhận quyền lợi, thành viên không tự sửa được.</p>
      </div>
      <div>
        <Label htmlFor="edit-birth-date">Ngày sinh</Label>
        <Input
          id="edit-birth-date"
          type="date"
          min="1900-01-01"
          aria-invalid={Boolean(errors.birthDate)}
          aria-describedby={errors.birthDate ? "edit-birth-date-error" : undefined}
          {...register("birthDate")}
        />
        <FieldError id="edit-birth-date-error">{errors.birthDate?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-region">Khu vực</Label>
        <Select
          id="edit-region"
          aria-invalid={Boolean(errors.region)}
          aria-describedby={errors.region ? "edit-region-error" : undefined}
          {...register("region")}
        >
          <option value="">Chưa chọn</option>
          {CREATOR_REGIONS.map((region) => (
            <option key={region} value={region}>
              {REGION_LABELS[region]}
            </option>
          ))}
        </Select>
        <FieldError id="edit-region-error">{errors.region?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="edit-joined-at">Ngày vào team</Label>
        <Input
          id="edit-joined-at"
          type="date"
          {...register("joinedAt")}
          aria-invalid={Boolean(errors.joinedAt)}
          aria-describedby={errors.joinedAt ? "edit-joined-at-error" : undefined}
        />
        <FieldError id="edit-joined-at-error">{errors.joinedAt?.message}</FieldError>
      </div>
      {canChangeStatus ? (
        <div>
          <Label htmlFor="edit-status">Trạng thái làm việc</Label>
          <Select id="edit-status" {...register("status")}>
            <option value="active">Đang làm</option>
            <option value="paused">Tạm nghỉ</option>
            <option value="left">Đã nghỉ</option>
          </Select>
        </div>
      ) : null}
      {canChangeRole ? (
        <div>
          <Label htmlFor="edit-role">Vai trò</Label>
          <Select id="edit-role" {...register("role")}>
            <option value="member">Thành viên</option>
            <option value="admin">Quản trị viên</option>
          </Select>
        </div>
      ) : null}
      <div>
        <Label htmlFor="edit-note">Ghi chú nội bộ (chỉ quản trị thấy)</Label>
        <Textarea
          id="edit-note"
          rows={3}
          {...register("adminNote")}
          aria-invalid={Boolean(errors.adminNote)}
          aria-describedby={errors.adminNote ? "edit-note-error" : undefined}
        />
        <FieldError id="edit-note-error">{errors.adminNote?.message}</FieldError>
      </div>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Lưu thay đổi
      </Button>
    </form>
  );
}
