"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { toDateInputValue } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { createTaskAction, listTaskAssigneesAction, listTaskTrendsAction, updateTaskAction } from "../actions";
import { createTaskSchema, type TaskInput, type TaskOutput } from "../schemas";
import type { TaskItem } from "../types";

export function TaskForm({ task, onDone }: { task?: TaskItem; onDone: () => Promise<void> }) {
  const assignees = useQuery({
    queryKey: ["task-assignees"],
    queryFn: async () => unwrap(await listTaskAssigneesAction({})),
    staleTime: 60_000,
  });
  const trends = useQuery({
    queryKey: ["task-trends"],
    queryFn: async () => unwrap(await listTaskTrendsAction({})),
    staleTime: 60_000,
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaskInput, unknown, TaskOutput>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: task?.title ?? "",
      brief: task?.brief ?? "",
      assigneeId: task?.assigneeId ?? "",
      dueAt: task?.dueAt ? toDateInputValue(task.dueAt) : "",
      referenceUrl: task?.referenceUrl ?? "",
      trendId: task?.trendId ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = task ? await updateTaskAction({ ...values, id: task.id }) : await createTaskAction(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) setError(name as keyof TaskInput, { message });
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success(task ? "Đã cập nhật việc." : "Đã giao việc cho thành viên.");
    await onDone();
  });

  if (assignees.isPending) return <Skeleton className="h-64 w-full rounded-md" />;
  if (assignees.isError) {
    return (
      <p role="alert" className="text-sm text-danger-ink">
        {assignees.error.message}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="task-title">Tiêu đề</Label>
        <Input
          id="task-title"
          placeholder="Ví dụ: Edit video 30s theo trend mới"
          {...register("title")}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "task-title-error" : undefined}
        />
        <FieldError id="task-title-error">{errors.title?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="task-assignee">Người nhận việc</Label>
        <Select
          id="task-assignee"
          {...register("assigneeId")}
          aria-invalid={Boolean(errors.assigneeId)}
          aria-describedby={errors.assigneeId ? "task-assignee-error" : undefined}
        >
          <option value="">Chọn thành viên</option>
          {assignees.data.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
              {user.username ? ` (@${user.username})` : ""}
            </option>
          ))}
        </Select>
        <FieldError id="task-assignee-error">{errors.assigneeId?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="task-brief">Mô tả (không bắt buộc)</Label>
        <Textarea
          id="task-brief"
          rows={4}
          placeholder="Yêu cầu cụ thể, thời lượng, phong cách, lưu ý..."
          {...register("brief")}
          aria-invalid={Boolean(errors.brief)}
          aria-describedby={errors.brief ? "task-brief-error" : undefined}
        />
        <FieldError id="task-brief-error">{errors.brief?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="task-trend">Trend liên quan (không bắt buộc)</Label>
        <Select
          id="task-trend"
          disabled={trends.isPending}
          {...register("trendId")}
          aria-invalid={Boolean(errors.trendId)}
          aria-describedby={errors.trendId ? "task-trend-error" : undefined}
        >
          <option value="">Không gắn trend</option>
          {(trends.data ?? []).map((trend) => (
            <option key={trend.id} value={trend.id}>
              {trend.type === "sound" ? "[Nhạc] " : "[CapCut] "}
              {trend.title || "Không có tiêu đề"}
            </option>
          ))}
        </Select>
        <FieldError id="task-trend-error">{errors.trendId?.message}</FieldError>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="task-due">Hạn hoàn thành (không bắt buộc)</Label>
          <Input
            id="task-due"
            type="date"
            {...register("dueAt")}
            aria-invalid={Boolean(errors.dueAt)}
            aria-describedby={errors.dueAt ? "task-due-error" : undefined}
          />
          <FieldError id="task-due-error">{errors.dueAt?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="task-reference">Link tham khảo (không bắt buộc)</Label>
          <Input
            id="task-reference"
            inputMode="url"
            autoCapitalize="none"
            placeholder="https://..."
            {...register("referenceUrl")}
            aria-invalid={Boolean(errors.referenceUrl)}
            aria-describedby={errors.referenceUrl ? "task-reference-error" : undefined}
          />
          <FieldError id="task-reference-error">{errors.referenceUrl?.message}</FieldError>
        </div>
      </div>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        {task ? "Lưu thay đổi" : "Giao việc"}
      </Button>
    </form>
  );
}
