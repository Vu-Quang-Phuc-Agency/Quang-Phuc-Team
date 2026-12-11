"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, Inbox, MessageSquare, Paperclip, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatDateTime, formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listFeedbackAction, updateFeedbackStatusAction } from "../actions";
import { FEEDBACK_CATEGORY_LABEL, FEEDBACK_STATUS_LABEL, FEEDBACK_STATUS_VARIANT } from "../schemas";

type StatusFilter = "all" | keyof typeof FEEDBACK_STATUS_LABEL;
type CategoryFilter = "all" | keyof typeof FEEDBACK_CATEGORY_LABEL;
type FeedbackRow = Extract<Awaited<ReturnType<typeof listFeedbackAction>>, { ok: true }>["data"][number];
type UpdateStatus = "received" | "in_progress" | "resolved";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "new", label: "Mới" },
  { value: "received", label: "Đã tiếp nhận" },
  { value: "in_progress", label: "Đang xử lý" },
  { value: "resolved", label: "Đã giải quyết" },
];

const NEXT_STATUS: Record<FeedbackRow["status"], UpdateStatus | null> = {
  new: "received",
  received: "in_progress",
  in_progress: "resolved",
  resolved: null,
};

const NEXT_LABEL: Record<UpdateStatus, string> = {
  received: "Tiếp nhận",
  in_progress: "Bắt đầu xử lý",
  resolved: "Đánh dấu đã giải quyết",
};

export function AdminFeedbackList() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<FeedbackRow | null>(null);
  const [note, setNote] = useState("");
  const [nextStatus, setNextStatus] = useState<UpdateStatus>("received");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["feedback-admin"],
    queryFn: async () => unwrap(await listFeedbackAction({ status: "all", q: "" })),
  });

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => {
    const base: Record<StatusFilter, number> = {
      all: rows.length,
      new: 0,
      received: 0,
      in_progress: 0,
      resolved: 0,
    };
    for (const row of rows) base[row.status] += 1;
    return base;
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (category !== "all" && row.category !== category) return false;
      if (!needle) return true;
      return [row.code, row.fullName, row.contact, row.title, row.content].join(" ").toLowerCase().includes(needle);
    });
  }, [rows, status, category, q]);

  function openFeedback(row: FeedbackRow) {
    setSelected(row);
    setNote(row.adminNote);
    setNextStatus(NEXT_STATUS[row.status] ?? "resolved");
    setError(null);
  }

  async function save(statusValue: UpdateStatus = nextStatus) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const result = await updateFeedbackStatusAction({ id: selected.id, status: statusValue, adminNote: note });
      if (!result.ok) {
        setError(
          result.error.fields ? (Object.values(result.error.fields)[0] ?? result.error.message) : result.error.message,
        );
        return;
      }
      toast.success("Đã cập nhật góp ý.");
      setSelected((current) =>
        current ? { ...current, status: statusValue, adminNote: note, updatedAt: new Date() } : current,
      );
      setNextStatus(NEXT_STATUS[statusValue] ?? "resolved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["feedback-admin"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    } catch {
      setError("Không cập nhật được góp ý. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Góp ý"
        description={
          rows.length > 0
            ? `${counts.new} mới · ${counts.received + counts.in_progress} đang xử lý · ${counts.resolved} đã giải quyết`
            : "Góp ý gửi từ trang /thongtin."
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Tìm theo mã, người gửi, liên hệ hoặc nội dung"
            aria-label="Tìm góp ý"
            className="pl-12"
          />
        </div>
        <Select
          value={category}
          onChange={(event) => setCategory(event.target.value as CategoryFilter)}
          aria-label="Lọc theo loại góp ý"
          className="sm:w-56"
        >
          <option value="all">Mọi loại góp ý</option>
          {Object.entries(FEEDBACK_CATEGORY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <div role="group" aria-label="Lọc trạng thái góp ý" className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((item) => (
          <Chip key={item.value} active={status === item.value} onClick={() => setStatus(item.value)}>
            {item.label}
            <span className={status === item.value ? "ml-1.5 text-white/75" : "ml-1.5 text-muted"}>
              {counts[item.value]}
            </span>
          </Chip>
        ))}
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            text={rows.length === 0 ? "Chưa có góp ý nào." : "Không có góp ý phù hợp với bộ lọc."}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => openFeedback(row)}
                className="w-full rounded-lg border border-line bg-card p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:translate-y-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={FEEDBACK_STATUS_VARIANT[row.status]}>{FEEDBACK_STATUS_LABEL[row.status]}</Badge>
                      <Badge variant="neutral">{FEEDBACK_CATEGORY_LABEL[row.category]}</Badge>
                      <span className="font-mono text-caption text-muted">{row.code}</span>
                    </div>
                    <p className="mt-2 truncate text-sm font-semibold text-ink">{row.title}</p>
                    <p className="mt-0.5 truncate text-caption text-muted">
                      {row.fullName} · {row.contact} · {formatRelative(row.createdAt)}
                    </p>
                  </div>
                  <ChevronRight className="mt-2 size-5 shrink-0 text-muted" aria-hidden />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!busy && !open) setSelected(null);
        }}
        title={selected ? selected.title : "Chi tiết góp ý"}
        description={selected ? `${selected.code} · ${formatDateTime(selected.createdAt)}` : undefined}
      >
        {selected ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={FEEDBACK_STATUS_VARIANT[selected.status]}>{FEEDBACK_STATUS_LABEL[selected.status]}</Badge>
              <Badge variant="neutral">{FEEDBACK_CATEGORY_LABEL[selected.category]}</Badge>
            </div>

            <div>
              <p className="text-sm font-semibold text-ink">
                {selected.fullName} <span className="font-normal text-muted">· {selected.contact}</span>
              </p>
              {selected.handlerName ? (
                <p className="mt-0.5 text-caption text-muted">Phụ trách: {selected.handlerName}</p>
              ) : null}
            </div>

            <p className="rounded-md bg-surface/70 px-3 py-3 text-sm whitespace-pre-line text-body">
              {selected.content}
            </p>

            {selected.attachmentId ? (
              <Button asChild variant="secondary" className="justify-start">
                <a href={`/api/files/${selected.attachmentId}`} target="_blank" rel="noreferrer">
                  <Paperclip aria-hidden />
                  {selected.attachmentName ?? "Tệp đính kèm"}
                </a>
              </Button>
            ) : null}

            <div className="border-t border-line-soft pt-4">
              <Label htmlFor="feedback-status">Trạng thái xử lý</Label>
              <Select
                id="feedback-status"
                value={nextStatus}
                onChange={(event) => setNextStatus(event.target.value as UpdateStatus)}
              >
                <option value="received">Đã tiếp nhận</option>
                <option value="in_progress">Đang xử lý</option>
                <option value="resolved">Đã giải quyết</option>
              </Select>

              <Label htmlFor="feedback-note" className="mt-3">
                Ghi chú xử lý (nội bộ)
              </Label>
              <Textarea
                id="feedback-note"
                rows={4}
                value={note}
                maxLength={2_000}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Ghi lại hướng xử lý, người phụ trách hoặc kết quả…"
              />

              {error ? (
                <p role="alert" className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
                  {error}
                </p>
              ) : null}

              <div className="mt-3 flex flex-col gap-2">
                {NEXT_STATUS[selected.status] ? (
                  <Button type="button" loading={busy} onClick={() => save(NEXT_STATUS[selected.status] ?? "resolved")}>
                    <CheckCircle2 aria-hidden />
                    {NEXT_LABEL[NEXT_STATUS[selected.status] ?? "resolved"]}
                  </Button>
                ) : null}
                <Button type="button" variant="secondary" disabled={busy} onClick={() => save()}>
                  <MessageSquare aria-hidden />
                  Lưu ghi chú &amp; trạng thái
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
