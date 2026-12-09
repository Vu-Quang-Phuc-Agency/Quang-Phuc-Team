"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, BookOpen, CalendarDays, ClipboardList, ExternalLink, Play, RotateCcw, Send } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatDate, formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { cn } from "@/lib/utils";
import { listMyTasksAction, startTaskAction, submitTaskAction } from "../actions";
import { submitTaskSchema, TASK_FILTER_LABEL, TASK_FILTERS, type SubmitTaskInput, type TaskFilter } from "../schemas";
import type { TaskItem } from "../types";
import { TaskStatusBadge } from "./task-status-badge";

function isOverdue(task: TaskItem) {
  return (
    task.dueAt !== null &&
    new Date(task.dueAt).getTime() < Date.now() &&
    (task.status === "assigned" || task.status === "in_progress" || task.status === "rejected")
  );
}

export function MyTasks() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<TaskFilter>("todo");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submittingTask, setSubmittingTask] = useState<TaskItem | null>(null);

  const query = useQuery({
    queryKey: ["tasks", "mine", filter],
    queryFn: async () => unwrap(await listMyTasksAction({ filter })),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["tasks"] });
  const items = query.data?.items ?? [];
  const counts = query.data?.counts;

  const start = async (task: TaskItem) => {
    setBusyId(task.id);
    const result = await startTaskAction({ id: task.id });
    setBusyId(null);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    void refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-h1 font-bold">Việc của tôi</h1>
        <p className="mt-1 text-sm text-body">Việc được giao, video đã gửi và phản hồi từ quản trị.</p>
      </div>

      <div
        role="group"
        aria-label="Lọc theo trạng thái việc"
        className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {TASK_FILTERS.map((value) => (
          <Chip key={value} active={filter === value} onClick={() => setFilter(value)}>
            {TASK_FILTER_LABEL[value]}
            {counts ? (
              <span className={filter === value ? "ml-1.5 text-bg/70" : "ml-1.5 text-muted"}>{counts[value]}</span>
            ) : null}
          </Chip>
        ))}
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            text={
              filter === "todo"
                ? "Chưa có việc nào cần làm. Việc mới sẽ xuất hiện ở đây kèm thông báo."
                : "Không có việc nào ở mục này."
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((task) => {
            const overdue = isOverdue(task);
            return (
              <li key={task.id}>
                <Card className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{task.title}</p>
                      <p className="text-caption text-muted">Giao {formatRelative(task.createdAt)}</p>
                    </div>
                    <TaskStatusBadge status={task.status} />
                  </div>

                  {task.brief ? <p className="text-sm whitespace-pre-line text-body">{task.brief}</p> : null}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption">
                    {task.dueAt ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-muted",
                          overdue && "font-semibold text-danger-ink",
                        )}
                      >
                        <CalendarDays className="size-3.5" aria-hidden />
                        Hạn {formatDate(task.dueAt)}
                        {overdue ? " · Quá hạn" : ""}
                      </span>
                    ) : null}
                    {task.trendUrl ? (
                      <a
                        href={task.trendUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand-ink"
                      >
                        Trend tham khảo
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                    {task.referenceUrl ? (
                      <a
                        href={task.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand-ink"
                      >
                        Link tham khảo
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                    {task.skillSlug ? (
                      <Link
                        href={`/hoc/${task.skillSlug}` as Route}
                        className="inline-flex items-center gap-1 font-semibold text-brand-ink"
                      >
                        <BookOpen className="size-3.5" aria-hidden />
                        {task.skillTitle ?? "Bài cách làm"}
                      </Link>
                    ) : null}
                  </div>

                  {task.status === "rejected" && task.reviewNote ? (
                    <div className="flex gap-2 rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <p>
                        <span className="font-semibold">Yêu cầu sửa: </span>
                        {task.reviewNote}
                      </p>
                    </div>
                  ) : null}

                  {task.status === "submitted" ? (
                    <div className="rounded-sm bg-warning-tint px-3 py-2 text-caption text-warning-ink">
                      <p>
                        Đã gửi {task.submittedAt ? formatRelative(task.submittedAt) : ""}. Đang chờ quản trị duyệt.
                        {task.submissionUrl ? (
                          <a
                            href={task.submissionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-1 font-semibold underline"
                          >
                            Xem video đã gửi
                          </a>
                        ) : null}
                      </p>
                      {task.submissionNote ? <p className="mt-1 text-body">{task.submissionNote}</p> : null}
                    </div>
                  ) : null}

                  {task.status === "approved" ? (
                    <div className="rounded-sm bg-success-tint px-3 py-2 text-caption text-success-ink">
                      {task.reviewNote ? <p>{task.reviewNote}</p> : <p>Video đã được duyệt.</p>}
                    </div>
                  ) : null}

                  {task.status === "cancelled" && task.reviewNote ? (
                    <p className="rounded-sm bg-surface/70 px-3 py-2 text-caption text-body">{task.reviewNote}</p>
                  ) : null}

                  {task.status === "assigned" || task.status === "in_progress" || task.status === "rejected" ? (
                    <div className="flex flex-wrap gap-2">
                      {task.status === "assigned" ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={busyId === task.id}
                          onClick={() => void start(task)}
                        >
                          <Play aria-hidden />
                          Bắt đầu
                        </Button>
                      ) : null}
                      <Button size="sm" onClick={() => setSubmittingTask(task)}>
                        {task.status === "rejected" ? <RotateCcw aria-hidden /> : <Send aria-hidden />}
                        {task.status === "rejected" ? "Gửi lại video" : "Gửi video"}
                      </Button>
                    </div>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={submittingTask !== null}
        onOpenChange={(open) => {
          if (!open) setSubmittingTask(null);
        }}
        title="Gửi video"
        description={submittingTask?.title}
      >
        {submittingTask ? (
          <SubmitForm
            key={submittingTask.id}
            task={submittingTask}
            onDone={async () => {
              setSubmittingTask(null);
              await refresh();
            }}
          />
        ) : null}
      </Sheet>
    </div>
  );
}

function SubmitForm({ task, onDone }: { task: TaskItem; onDone: () => Promise<void> }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SubmitTaskInput>({
    resolver: zodResolver(submitTaskSchema),
    defaultValues: {
      id: task.id,
      submissionUrl: task.submissionUrl ?? "",
      submissionNote: task.submissionNote,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await submitTaskAction(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) setError(name as keyof SubmitTaskInput, { message });
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Đã gửi video. Quản trị sẽ duyệt sớm.");
    await onDone();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="submission-url">Link video</Label>
        <Input
          id="submission-url"
          inputMode="url"
          autoCapitalize="none"
          placeholder="https://drive.google.com/..."
          {...register("submissionUrl")}
          aria-invalid={Boolean(errors.submissionUrl)}
          aria-describedby={errors.submissionUrl ? "submission-url-error" : undefined}
        />
        <FieldError id="submission-url-error">{errors.submissionUrl?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="submission-note">Ghi chú (không bắt buộc)</Label>
        <Textarea
          id="submission-note"
          rows={3}
          placeholder="Mô tả ngắn hoặc điểm cần quản trị lưu ý."
          {...register("submissionNote")}
          aria-invalid={Boolean(errors.submissionNote)}
          aria-describedby={errors.submissionNote ? "submission-note-error" : undefined}
        />
        <FieldError id="submission-note-error">{errors.submissionNote?.message}</FieldError>
      </div>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Gửi video
      </Button>
    </form>
  );
}
