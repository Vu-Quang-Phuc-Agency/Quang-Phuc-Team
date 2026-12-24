"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { updateApplicationDetailsAction } from "../actions";
import { applicationDetailsSchema, type ApplicationDetails } from "../schemas";
import { ApplicationFields } from "./application-fields";

/** Admin corrects an application before approving it. */
export function ApplicationEditForm({
  id,
  details,
  onSaved,
  onCancel,
}: {
  id: string;
  details: ApplicationDetails;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ApplicationDetails>({ resolver: zodResolver(applicationDetailsSchema), defaultValues: details });
  const { isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await updateApplicationDetailsAction({ id, ...values });
      if (!result.ok) {
        const fields = Object.entries(result.error.fields ?? {});
        for (const [name, message] of fields) form.setError(name as keyof ApplicationDetails, { message });
        if (fields.length === 0) setError(result.error.message);
        return;
      }
      toast.success("Đã lưu thông tin hồ sơ.");
      await onSaved();
    } catch {
      setError("Không lưu được thông tin. Hãy thử lại.");
    }
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <ApplicationFields idPrefix="app-edit" />
        {error ? (
          <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
            {error}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onCancel}>
            Hủy
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? null : <Save aria-hidden />}
            Lưu thông tin
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
