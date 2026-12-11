"use client";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, ExternalLink, Pencil, Plus, RotateCcw, Search, XCircle } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatDate, formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { cancelTaskAction, listAdminTasksAction, reviewTaskAction } from "../actions";
import type { TaskFilter } from "../schemas";
import type { TaskItem } from "../types";
import { TaskForm } from "./task-form";
import { TaskStatusBadge } from "./task-status-badge";

const TABS = [
  { value: "submitted", label: "Chờ duyệt" },
  { value: "todo", label: "Đang làm" },
  { value: "all", label: "Tất cả" },
] as const satisfies readonly { value: TaskFilter; label: string }[];

type DecisionMode = "approved" | "rejected" | "cancelled";

const DECISION_COPY: Record<DecisionMode, { title: string; description: string; label: string; success: string }> = {
  approved: {
    title: "Duyệt video",
    description: "Video sẽ được đánh dấu đã duyệt. Ghi chú là không bắt buộc.",
    label: "Duyệt video",
    success: "Đã duyệt video.",
  },
  rejected: {
    title: "Yêu cầu sửa",
    description: "Thành viên sẽ nhận thông báo kèm lý do để làm lại.",
    label: "Yêu cầu sửa",
    success: "Đã gửi yêu cầu sửa.",
  },
  cancelled: {
    title: "Hủy việc",
    description: "Việc sẽ đóng lại và không thể mở lại.",
    label: "Hủy việc",
    success: "Đã hủy việc.",
  },
};

export function TaskBoard() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<TaskFilter>("submitted");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q.trim(), 300);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [deciding, setDeciding] = useState<{ task: TaskItem; mode: DecisionMode } | null>(null);

  const query = useQuery({
    queryKey: ["tasks-admin", filter, debouncedQ],
    queryFn: async () => unwrap(await listAdminTasksAction({ filter, q: debouncedQ || undefined })),
    placeholderData: keepPreviousData,
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["tasks"] }),
      queryClient.invalidateQueries({ queryKey: ["tasks-admin"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };

  const closeForm = async () => {
    setFormOpen(false);
    setEditingTask(null);
    await refresh();
  };

  const closeDecision = async () => {
    setDeciding(null);
    await refresh();
  };

  const items = query.data?.items ?? [];
  const counts = query.data?.counts;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Giao việc"
        description="Giao việc, theo dõi tiến độ và duyệt video."
        action={
          <Button
            onClick={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
          >
            <Plus aria-hidden />
            Giao việc
          </Button>
        }
      />

      <div className="flex flex-col gap-3 rounded-lg border border-line bg-card p-3.5 shadow-card">
        <SegmentedControl options={TABS} value={filter} onChange={setFilter} label="Lọc việc" />
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            type="search"
            value={q}
            maxLength={60}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tiêu đề, mô tả hoặc người nhận"
            aria-label="Tìm việc"
            className="rounded-full pl-11"
          />
        </div>
      </div>

      {counts ? (
        <p className="text-caption text-muted">
          {counts.todo} việc đang làm · {counts.submitted} chờ duyệt · {counts.rejected} cần sửa
        </p>
      ) : null}

      {query.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <QueryError message={query.error.message} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            text={
              q.trim()
                ? "Không có việc nào phù hợp."
                : filter === "submitted"
                  ? "Không có video nào chờ duyệt."
                  : 'Chưa có việc nào. Bấm "Giao việc" để bắt đầu.'
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((task) => (
            <li key={task.id}>
              <Card className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={task.assigneeName} src={task.assigneeImage} size={32} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{task.title}</p>
                      <p className="text-caption text-muted">
                        Giao cho {task.assigneeName} · {formatRelative(task.createdAt)}
                      </p>
                    </div>
                  </div>
                  <TaskStatusBadge status={task.status} />
                </div>

                {task.brief ? <p className="text-sm whitespace-pre-line text-body">{task.brief}</p> : null}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption">
                  {task.dueAt ? (
                    <span className="inline-flex items-center gap-1 text-muted">Hạn {formatDate(task.dueAt)}</span>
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
                      href={`/learn/${task.skillSlug}` as Route}
                      target="_blank"
                      className="font-semibold text-brand-ink"
                    >
                      {task.skillTitle ?? "Bài cách làm"}
                    </Link>
                  ) : null}
                </div>

                {task.status === "submitted" ? (
                  <div className="rounded-sm bg-warning-tint px-3 py-2 text-caption text-warning-ink">
                    <p>
                      Đã gửi {task.submittedAt ? formatRelative(task.submittedAt) : ""}.{" "}
                      {task.submissionUrl ? (
                        <a
                          href={task.submissionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold underline"
                        >
                          Xem video
                        </a>
                      ) : null}
                    </p>
                    {task.submissionNote ? <p className="mt-1 text-body">{task.submissionNote}</p> : null}
                  </div>
                ) : null}

                {task.reviewNote && task.status !== "submitted" ? (
                  <p className="rounded-sm bg-surface/70 px-3 py-2 text-caption text-body">{task.reviewNote}</p>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {task.status === "submitted" ? (
                    <>
                      <Button size="sm" onClick={() => setDeciding({ task, mode: "approved" })}>
                        <Check aria-hidden />
                        Duyệt
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setDeciding({ task, mode: "rejected" })}>
                        <RotateCcw aria-hidden />
                        Cần sửa
                      </Button>
                    </>
                  ) : null}
                  {task.status === "assigned" || task.status === "in_progress" || task.status === "rejected" ? (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditingTask(task);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil aria-hidden />
                        Sửa
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setDeciding({ task, mode: "cancelled" })}>
                        <XCircle aria-hidden />
                        Hủy
                      </Button>
                    </>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            setFormOpen(false);
            setEditingTask(null);
          }
        }}
        title={editingTask ? "Sửa việc" : "Giao việc"}
        description={
          editingTask
            ? `Chỉnh sửa việc đã giao cho ${editingTask.assigneeName}.`
            : "Chọn thành viên, mô tả yêu cầu và hạn hoàn thành."
        }
      >
        {formOpen ? (
          <TaskForm key={editingTask?.id ?? "new"} task={editingTask ?? undefined} onDone={closeForm} />
        ) : null}
      </Sheet>

      <Sheet
        open={deciding !== null}
        onOpenChange={(open) => {
          if (!open) setDeciding(null);
        }}
        title={deciding ? DECISION_COPY[deciding.mode].title : ""}
        description={deciding ? DECISION_COPY[deciding.mode].description : undefined}
      >
        {deciding ? (
          <DecisionForm
            key={`${deciding.task.id}-${deciding.mode}`}
            task={deciding.task}
            mode={deciding.mode}
            onDone={closeDecision}
          />
        ) : null}
      </Sheet>
    </div>
  );
}

function DecisionForm({ task, mode, onDone }: { task: TaskItem; mode: DecisionMode; onDone: () => Promise<void> }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = DECISION_COPY[mode];
  const noteRequired = mode === "rejected";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = note.trim();
    if (noteRequired && trimmed.length === 0) {
      setError("Hãy ghi lý do cần sửa.");
      return;
    }
    setBusy(true);
    const result =
      mode === "cancelled"
        ? await cancelTaskAction({ id: task.id, note: trimmed })
        : await reviewTaskAction({ id: task.id, decision: mode, note: trimmed });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.fields?.note ?? result.error.message);
      return;
    }
    toast.success(copy.success);
    await onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="decision-note">{noteRequired ? "Lý do cần sửa" : "Ghi chú (không bắt buộc)"}</Label>
        <Textarea
          id="decision-note"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "decision-note-error" : undefined}
          rows={3}
          value={note}
          maxLength={500}
          placeholder={
            mode === "approved"
              ? "Nhận xét ngắn cho thành viên."
              : mode === "rejected"
                ? "Nêu rõ phần cần chỉnh để thành viên làm lại."
                : "Lý do hủy việc (không bắt buộc)."
          }
          onChange={(e) => {
            setNote(e.target.value);
            if (error) setError(null);
          }}
        />
        <FieldError id="decision-note-error">{error ?? undefined}</FieldError>
      </div>
      <Button
        type="submit"
        size="lg"
        loading={busy}
        variant={mode === "approved" ? "primary" : "danger"}
        className="w-full"
      >
        {copy.label}
      </Button>
    </form>
  );
}
