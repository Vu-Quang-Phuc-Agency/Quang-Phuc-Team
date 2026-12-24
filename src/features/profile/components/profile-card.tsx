"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  Cake,
  Clapperboard,
  Fingerprint,
  ImagePlus,
  Link2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { CREATOR_REGIONS, formatBirthDate, REGION_LABELS, regionLabel, type CreatorRegion } from "@/lib/creator-fields";
import { formatDate } from "@/lib/format";
import { uploadFile } from "@/lib/upload";
import { setMyAvatar, updateOwnProfile } from "../actions";
import { updateOwnProfileSchema, type UpdateOwnProfileInput } from "../schemas";

type Props = {
  name: string;
  username: string;
  phone: string | null;
  contactEmail: string | null;
  facebookUrl: string | null;
  capcutId: string | null;
  capcutUid: string | null;
  birthDate: string | null;
  region: CreatorRegion | null;
  image: string | null;
  roleLabel: string;
  joinedAt: Date;
};

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3 py-2.5">
      <Icon className="size-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="ml-auto max-w-[62%] min-w-0 truncate text-right text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

const EmptyValue = () => <span className="font-normal text-muted">Chưa cập nhật</span>;

export function ProfileCard({
  name,
  username,
  phone,
  contactEmail,
  facebookUrl,
  capcutId,
  capcutUid,
  birthDate,
  region,
  image,
  roleLabel,
  joinedAt,
}: Props) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  return (
    <Card className="overflow-hidden p-0">
      <div className="relative h-24 overflow-hidden border-b border-line bg-brand-tint">
        <div aria-hidden className="absolute -top-10 -right-8 size-32 rounded-full bg-brand/10" />
        <div aria-hidden className="absolute -bottom-12 left-8 size-28 rounded-full bg-brand/10" />
        {roleLabel ? (
          <div className="absolute top-3 right-3">
            <Badge variant="brand">{roleLabel}</Badge>
          </div>
        ) : null}
      </div>
      <div className="px-4 pb-4">
        <div className="relative -mt-9 flex items-end gap-3">
          <Avatar name={name} src={image} size={64} className="ring-4" />
          <div className="min-w-0 flex-1 pb-1">
            <p className="truncate text-h3 font-bold text-ink">{name}</p>
            <p className="truncate text-sm text-muted">@{username}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>Thành viên từ {formatDate(joinedAt)}</Badge>
        </div>

        <dl className="mt-4 flex flex-col divide-y divide-line rounded-md border border-line bg-surface px-3">
          <InfoRow icon={Phone} label="Số điện thoại">
            {phone ?? <EmptyValue />}
          </InfoRow>
          <InfoRow icon={Mail} label="Email">
            {contactEmail ? (
              <a href={`mailto:${contactEmail}`} className="text-brand-ink hover:underline">
                {contactEmail}
              </a>
            ) : (
              <EmptyValue />
            )}
          </InfoRow>
          <InfoRow icon={Link2} label="Facebook">
            {facebookUrl ? (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-ink hover:underline"
              >
                Mở trang
              </a>
            ) : (
              <EmptyValue />
            )}
          </InfoRow>
          <InfoRow icon={Clapperboard} label="CapCut ID">
            {capcutId ?? <EmptyValue />}
          </InfoRow>
          <InfoRow icon={Fingerprint} label="CapCut UID">
            {capcutUid ?? <EmptyValue />}
          </InfoRow>
          <InfoRow icon={Cake} label="Ngày sinh">
            {birthDate ? formatBirthDate(birthDate) : <EmptyValue />}
          </InfoRow>
          <InfoRow icon={MapPin} label="Khu vực">
            {regionLabel(region) ?? <EmptyValue />}
          </InfoRow>
        </dl>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button asChild variant="secondary" loading={uploading}>
            <label className="cursor-pointer focus-within:ring-4 focus-within:ring-brand/30">
              <ImagePlus aria-hidden />
              Đổi ảnh
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const uploaded = await uploadFile(file, "avatar");
                    const result = await setMyAvatar({ fileId: uploaded.id });
                    if (!result.ok) throw new Error(result.error.message);
                    toast.success("Đã đổi ảnh đại diện.");
                    router.refresh();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Không đổi được ảnh. Hãy thử lại.");
                  } finally {
                    setUploading(false);
                    e.target.value = "";
                  }
                }}
              />
            </label>
          </Button>
          <Button onClick={() => setOpen(true)}>
            <Pencil aria-hidden />
            Sửa hồ sơ
          </Button>
        </div>
      </div>

      <Sheet open={open} onOpenChange={setOpen} title="Sửa hồ sơ" description="Cập nhật thông tin để team liên hệ bạn.">
        <div className="mb-4 flex items-center justify-between gap-3 rounded-md bg-surface px-3 py-2.5">
          <span className="text-sm text-muted">Tên đăng nhập</span>
          <span className="text-sm font-semibold text-ink">@{username}</span>
        </div>
        <div className="mb-4 rounded-md bg-surface px-3 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted">CapCut UID</span>
            <span className="min-w-0 truncate text-sm font-semibold text-ink">{capcutUid ?? <EmptyValue />}</span>
          </div>
          <p className="mt-1 text-caption text-muted">Cần thêm hoặc sửa UID, hãy nhắn ban quản trị.</p>
        </div>
        <EditProfileForm
          defaults={{
            name,
            phone: phone ?? "",
            contactEmail: contactEmail ?? "",
            facebookUrl: facebookUrl ?? "",
            capcutId: capcutId ?? "",
            birthDate: birthDate ?? "",
            region: region ?? "",
          }}
          onSaved={async () => {
            await queryClient.invalidateQueries();
            router.refresh();
            setOpen(false);
          }}
        />
      </Sheet>
    </Card>
  );
}

function EditProfileForm({ defaults, onSaved }: { defaults: UpdateOwnProfileInput; onSaved: () => Promise<void> }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateOwnProfileInput>({ resolver: zodResolver(updateOwnProfileSchema), defaultValues: defaults });

  const onSubmit = handleSubmit(async (values) => {
    const result = await updateOwnProfile(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) {
        setError(name as keyof UpdateOwnProfileInput, { message });
      }
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Đã lưu hồ sơ.");
    await onSaved();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="profile-name">Họ tên</Label>
        <Input
          id="profile-name"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "profile-name-error" : undefined}
          {...register("name")}
        />
        <FieldError id="profile-name-error">{errors.name?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="profile-phone">Số điện thoại</Label>
        <Input
          id="profile-phone"
          type="tel"
          inputMode="tel"
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? "profile-phone-error" : undefined}
          {...register("phone")}
        />
        <FieldError id="profile-phone-error">{errors.phone?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="profile-email">Email liên hệ</Label>
        <Input
          id="profile-email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={Boolean(errors.contactEmail)}
          aria-describedby={errors.contactEmail ? "profile-email-error" : undefined}
          {...register("contactEmail")}
        />
        <FieldError id="profile-email-error">{errors.contactEmail?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="profile-facebook">Facebook</Label>
        <Input
          id="profile-facebook"
          type="url"
          inputMode="url"
          placeholder="https://facebook.com/tenban"
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={Boolean(errors.facebookUrl)}
          aria-describedby={errors.facebookUrl ? "profile-facebook-error" : undefined}
          {...register("facebookUrl")}
        />
        <FieldError id="profile-facebook-error">{errors.facebookUrl?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="profile-capcut-id">CapCut ID</Label>
        <Input
          id="profile-capcut-id"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="vd: quangphuc.capcut"
          aria-invalid={Boolean(errors.capcutId)}
          aria-describedby={errors.capcutId ? "profile-capcut-id-error" : undefined}
          {...register("capcutId")}
        />
        <FieldError id="profile-capcut-id-error">{errors.capcutId?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="profile-birth-date">Ngày sinh</Label>
        <Input
          id="profile-birth-date"
          type="date"
          min="1900-01-01"
          aria-invalid={Boolean(errors.birthDate)}
          aria-describedby={errors.birthDate ? "profile-birth-date-error" : undefined}
          {...register("birthDate")}
        />
        <FieldError id="profile-birth-date-error">{errors.birthDate?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="profile-region">Khu vực</Label>
        <Select
          id="profile-region"
          aria-invalid={Boolean(errors.region)}
          aria-describedby={errors.region ? "profile-region-error" : undefined}
          {...register("region")}
        >
          <option value="">Chưa chọn</option>
          {CREATOR_REGIONS.map((region) => (
            <option key={region} value={region}>
              {REGION_LABELS[region]}
            </option>
          ))}
        </Select>
        <FieldError id="profile-region-error">{errors.region?.message}</FieldError>
      </div>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Lưu hồ sơ
      </Button>
    </form>
  );
}
