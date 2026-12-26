"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Send } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatDateTime, formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listAnnouncementsAction, sendAnnouncementAction } from "../actions";
import { announcementSchema, type AnnouncementInput } from "../schemas";

const HISTORY_KEY = ["announcements"] as const;
const EMPTY: AnnouncementInput = { title: "", body: "", link: "" };

/** Admin sends one message to every active member's bell (docs/01-scope.md §12.3). */
export function AnnouncementComposer() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AnnouncementInput | null>(null);
  const form = useForm<AnnouncementInput>({ resolver: zodResolver(announcementSchema), defaultValues: EMPTY });
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const body = useWatch({ control, name: "body" }) ?? "";
  const history = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: async () => unwrap(await listAnnouncementsAction({})),
  });

  // Validate first, then ask before anything reaches the team.
  const review = form.handleSubmit((values) => setDraft(values));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Thông báo cho team"
        description="Gửi vào chuông thông báo của mọi thành viên đang hoạt động."
      />

      <Card>
        <form onSubmit={review} noValidate className="flex flex-col gap-4">
          <div>
            <Label htmlFor="announcement-title">Tiêu đề</Label>
            <Input
              id="announcement-title"
              maxLength={120}
              placeholder="Ví dụ: Họp team tối nay 20h"
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={errors.title ? "announcement-title-error" : undefined}
              {...register("title")}
            />
            <FieldError id="announcement-title-error">{errors.title?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="announcement-body">Nội dung (không bắt buộc)</Label>
            <Textarea
              id="announcement-body"
              rows={4}
              maxLength={1000}
              aria-invalid={errors.body ? true : undefined}
              aria-describedby="announcement-body-hint"
              {...register("body")}
            />
            <p id="announcement-body-hint" className="mt-1 text-caption text-muted">
              {body.length}/1000 ký tự
            </p>
            <FieldError>{errors.body?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="announcement-link">Mở trang khi bấm (không bắt buộc)</Label>
            <Input
              id="announcement-link"
              placeholder="/trends"
              aria-invalid={errors.link ? true : undefined}
              aria-describedby={errors.link ? "announcement-link-error" : undefined}
              {...register("link")}
            />
            <FieldError id="announcement-link-error">{errors.link?.message}</FieldError>
          </div>
          <Button type="submit" className="self-start">
            <Send aria-hidden /> Gửi thông báo
          </Button>
        </form>
      </Card>

      <section aria-labelledby="announcement-history" className="flex flex-col gap-2.5">
        <h2 id="announcement-history" className="text-h3 font-semibold text-ink">
          Đã gửi
        </h2>
        {history.isPending ? (
          <Skeleton className="h-32 w-full rounded-lg" />
        ) : history.isError ? (
          <QueryError message={history.error.message} onRetry={() => void history.refetch()} />
        ) : history.data.length === 0 ? (
          <Card>
            <EmptyState icon={Megaphone} text="Chưa gửi thông báo nào." />
          </Card>
        ) : (
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {history.data.map((item) => (
                <li key={item.id} className="flex flex-col gap-0.5 px-4 py-3">
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  {item.body ? <p className="text-sm whitespace-pre-line text-body">{item.body}</p> : null}
                  <p className="text-caption text-muted">
                    {formatDateTime(item.createdAt)} · {item.senderName ?? "Tài khoản đã xóa"} · gửi tới{" "}
                    {formatNumber(item.recipients)} người{item.link ? ` · mở ${item.link}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <ConfirmSheet
        open={draft !== null}
        onOpenChange={(open) => (open ? null : setDraft(null))}
        title="Gửi thông báo cho cả team?"
        description="Mọi thành viên đang hoạt động sẽ thấy thông báo này trong chuông. Gửi rồi thì không thu hồi được."
        confirmLabel="Gửi ngay"
        onConfirm={async () => {
          if (!draft) return { ok: true };
          const result = await sendAnnouncementAction(draft);
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success(`Đã gửi tới ${formatNumber(result.data.recipients)} thành viên.`);
          form.reset(EMPTY);
          await queryClient.invalidateQueries({ queryKey: HISTORY_KEY });
          return { ok: true };
        }}
      >
        {draft ? (
          <div className="mb-4 rounded-md border border-line bg-surface p-3">
            <p className="text-sm font-semibold text-ink">{draft.title}</p>
            {draft.body ? <p className="mt-0.5 text-sm whitespace-pre-line text-body">{draft.body}</p> : null}
          </div>
        ) : null}
      </ConfirmSheet>
    </div>
  );
}
