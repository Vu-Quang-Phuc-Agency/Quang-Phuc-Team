"use client";
import { ExternalLink } from "lucide-react";
import type { HTMLInputTypeAttribute, InputHTMLAttributes } from "react";
import { useFormContext } from "react-hook-form";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { CAPCUT_UID_HELP_URL, CREATOR_REGIONS, REGION_LABELS } from "@/lib/creator-fields";
import { cn } from "@/lib/utils";
import { APPLICATION_FIELD_LABEL, type ApplicationDetails, type ApplicationField } from "../schemas";

const NO_CORRECTION = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

/** The seven creator fields, shared by the public form and the admin editor. Needs a FormProvider. */
export function ApplicationFields({ idPrefix }: { idPrefix: string }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<ApplicationDetails>();

  function field(
    name: ApplicationField,
    props: InputHTMLAttributes<HTMLInputElement> & { type?: HTMLInputTypeAttribute },
    className?: string,
  ) {
    const id = `${idPrefix}-${name}`;
    const message = errors[name]?.message;
    return (
      <div className={className}>
        <Label htmlFor={id}>{APPLICATION_FIELD_LABEL[name]}</Label>
        <Input
          id={id}
          aria-required
          aria-invalid={Boolean(message)}
          aria-describedby={message ? `${id}-error` : undefined}
          {...props}
          {...register(name)}
        />
        <FieldError id={`${id}-error`}>{message}</FieldError>
      </div>
    );
  }

  const regionId = `${idPrefix}-region`;
  const uidId = `${idPrefix}-capcutUid`;
  const uidError = errors.capcutUid?.message;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {field("fullName", { autoComplete: "name", placeholder: "vd: Nguyễn Văn An" })}
      {field("phone", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "vd: 0912345678" })}
      {field("capcutId", { ...NO_CORRECTION, placeholder: "vd: quangphuc.capcut" })}
      <div>
        <Label htmlFor={uidId}>{APPLICATION_FIELD_LABEL.capcutUid}</Label>
        <Input
          id={uidId}
          inputMode="numeric"
          autoComplete="off"
          placeholder="vd: 7234567890123456789"
          aria-required
          aria-invalid={Boolean(uidError)}
          aria-describedby={cn(`${uidId}-hint`, uidError && `${uidId}-error`)}
          {...register("capcutUid")}
        />
        <FieldError id={`${uidId}-error`}>{uidError}</FieldError>
        <p id={`${uidId}-hint`} className="mt-1.5 text-caption text-muted">
          Mở CapCut trên web, vào Hồ sơ → Cài đặt để xem UID.{" "}
          <a
            href={CAPCUT_UID_HELP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-brand-ink hover:underline"
          >
            Xem hướng dẫn
            <ExternalLink className="size-3" aria-hidden />
          </a>
        </p>
      </div>
      {field("birthDate", { type: "date", autoComplete: "bday", min: "1900-01-01" })}
      <div>
        <Label htmlFor={regionId}>{APPLICATION_FIELD_LABEL.region}</Label>
        <Select
          id={regionId}
          aria-required
          aria-invalid={Boolean(errors.region)}
          aria-describedby={errors.region ? `${regionId}-error` : undefined}
          {...register("region")}
        >
          <option value="">Chọn khu vực</option>
          {CREATOR_REGIONS.map((region) => (
            <option key={region} value={region}>
              {REGION_LABELS[region]}
            </option>
          ))}
        </Select>
        <FieldError id={`${regionId}-error`}>{errors.region?.message}</FieldError>
      </div>
      {field(
        "contactEmail",
        { ...NO_CORRECTION, type: "email", inputMode: "email", autoComplete: "email", placeholder: "tenban@gmail.com" },
        "sm:col-span-2",
      )}
    </div>
  );
}
