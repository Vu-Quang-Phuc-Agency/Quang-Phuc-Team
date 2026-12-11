"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Inbox,
  Search,
  Send,
  UserCheck,
  UserX,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatDateTime, formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import {
  approveApplicationAction,
  getApplicationAction,
  listApplicationsAction,
  rejectApplicationAction,
  requestApplicationInfoAction,
  startReviewAction,
  updateApplicationNoteAction,
} from "../actions";
import {
  APPLICATION_FIELD_LABEL,
  APPLICATION_STATUS_LABEL,
  APPLICATION_STATUS_VARIANT,
  APPLICATION_UPDATE_FIELDS,
  type ApplicationUpdateField,
} from "../schemas";

type StatusFilter = "all" | keyof typeof APPLICATION_STATUS_LABEL;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "PENDING_APPROVAL", label: "Chờ duyệt" },
  { value: "UNDER_REVIEW", label: "Đang xem xét" },
  { value: "NEED_MORE_INFO", label: "Cần bổ sung" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "REJECTED", label: "Từ chối" },
];

const REJECT_REASONS = [
  "Hồ sơ chưa phù hợp với nhu cầu hiện tại của team.",
  "Thông tin trong hồ sơ chưa đủ rõ ràng để xét duyệt.",
  "Kinh nghiệm hiện tại chưa phù hợp với nhóm/bộ phận đã chọn.",
  "Đợt tuyển hiện tại đã đủ số lượng.",
];

type Panel = "approve" | "reject" | "request" | null;

export function AdminApplicationList() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [requestedFields, setRequestedFields] = useState<ApplicationUpdateField[] | null>(null);
  const [internalNote, setInternalNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["applications-admin"],
    queryFn: async () => unwrap(await listApplicationsAction({ status: "all", q: "" })),
  });

  const detail = useQuery({
    queryKey: ["application", selectedId],
    queryFn: async () => unwrap(await getApplicationAction({ id: selectedId ?? "" })),
    enabled: Boolean(selectedId),
  });

  const rows = useMemo(() => list.data ?? [], [list.data]);
  const counts = useMemo(() => {
    const base: Record<StatusFilter, number> = {
      all: rows.length,
      PENDING_APPROVAL: 0,
      UNDER_REVIEW: 0,
      NEED_MORE_INFO: 0,
      APPROVED: 0,
      REJECTED: 0,
    };
    for (const row of rows) base[row.status] += 1;
    return base;
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "all" && row.status !== filter) return false;
      if (!needle) return true;
      return [row.code, row.fullName, row.username, row.phone, row.department].join(" ").toLowerCase().includes(needle);
    });
  }, [rows, filter, q]);

  function openDetail(id: string) {
    setSelectedId(id);
    setPanel(null);
    setActionMessage("");
    setRequestedFields(null);
    setInternalNote(null);
    setError(null);
  }

  function closeDetail(open: boolean) {
    if (!busy && !open) setSelectedId(null);
  }

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["applications-admin"] }),
      queryClient.invalidateQueries({ queryKey: ["application", selectedId] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  }

  async function run(
    action: () => Promise<{ ok: true } | { ok: false; error: { message: string; fields?: Record<string, string> } }>,
    message: string,
  ) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        const fieldMessage = result.error.fields ? Object.values(result.error.fields)[0] : undefined;
        setError(fieldMessage ?? result.error.message);
        return;
      }
      toast.success(message);
      setPanel(null);
      setActionMessage("");
      await refresh();
    } catch {
      setError("Không thực hiện được thao tác. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const data = detail.data;
  const effectiveRequested = requestedFields ?? data?.requestedFields ?? [];
  const noteValue = internalNote ?? data?.internalNote ?? "";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Hồ sơ đăng ký"
        description={
          rows.length > 0
            ? `${counts.PENDING_APPROVAL} chờ duyệt · ${counts.UNDER_REVIEW} đang xem xét · ${counts.NEED_MORE_INFO} cần bổ sung`
            : "Hồ sơ thành viên gửi từ trang /thongtin."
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
            placeholder="Tìm theo mã, tên, tài khoản hoặc số điện thoại"
            aria-label="Tìm hồ sơ"
            className="pl-12"
          />
        </div>
        <p className="shrink-0 text-sm text-muted">{filtered.length} hồ sơ</p>
      </div>

      <div role="group" aria-label="Lọc hồ sơ" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Chip key={item.value} active={filter === item.value} onClick={() => setFilter(item.value)}>
            {item.label}
            <span className={filter === item.value ? "ml-1.5 text-white/75" : "ml-1.5 text-muted"}>
              {counts[item.value]}
            </span>
          </Chip>
        ))}
      </div>

      {list.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : list.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {list.error.message}
          </p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            text={rows.length === 0 ? "Chưa có hồ sơ đăng ký nào." : "Không có hồ sơ phù hợp với bộ lọc."}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => openDetail(row.id)}
                className="w-full rounded-lg border border-line bg-card p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:translate-y-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={APPLICATION_STATUS_VARIANT[row.status]}>
                        {APPLICATION_STATUS_LABEL[row.status]}
                      </Badge>
                      <span className="font-mono text-caption text-muted">{row.code}</span>
                    </div>
                    <p className="mt-2 truncate text-sm font-semibold text-ink">
                      {row.fullName} <span className="font-normal text-muted">@{row.username}</span>
                    </p>
                    <p className="mt-0.5 truncate text-caption text-muted">
                      {row.department} · {row.phone} · {formatRelative(row.submittedAt)}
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
        open={selectedId !== null}
        onOpenChange={closeDetail}
        title={data ? data.fullName : "Chi tiết hồ sơ"}
        description={data ? `${data.code} · Gửi ${formatDateTime(data.submittedAt)}` : undefined}
      >
        {detail.isPending ? (
          <Skeleton className="h-64 w-full rounded-lg" />
        ) : detail.isError ? (
          <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
            {detail.error.message}
          </p>
        ) : data ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={APPLICATION_STATUS_VARIANT[data.status]}>{APPLICATION_STATUS_LABEL[data.status]}</Badge>
              <span className="text-caption text-muted">Cập nhật {formatRelative(data.updatedAt)}</span>
            </div>

            {data.adminMessage ? (
              <div className="rounded-md bg-surface/70 px-3 py-2 text-sm">
                <p className="text-caption font-semibold text-muted">Lời nhắn đã gửi người đăng ký</p>
                <p className="mt-1 whitespace-pre-line text-body">{data.adminMessage}</p>
              </div>
            ) : null}

            <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
              <Info label="Tên đăng nhập" value={`@${data.username}`} />
              <Info label="Nhóm / bộ phận" value={data.department} />
              <Info label="Số điện thoại" value={data.phone} />
              <Info label="Zalo" value={`${data.zaloName} · ${data.zaloPhone}`} />
              <Info label="Email" value={data.contactEmail || "Không có"} />
              <Info label="Kinh nghiệm CapCut" value={data.capcutExperience} />
              <Info label="Thời gian tham gia" value={data.availability} />
              <Info label="Kỹ năng" value={data.skills.length > 0 ? data.skills.join(" · ") : "Chưa chọn"} />
            </dl>

            <DetailText label="Lý do tham gia" value={data.reason} />
            {data.otherSkills ? <DetailText label="Kỹ năng khác" value={data.otherSkills} /> : null}
            {data.introduction ? <DetailText label="Giới thiệu bản thân" value={data.introduction} /> : null}

            {data.status === "APPROVED" && data.userId ? (
              <Button asChild variant="secondary" className="justify-start">
                <Link href={`/admin/members/${data.userId}` as Route}>
                  <UserCheck aria-hidden />
                  Mở hồ sơ thành viên
                </Link>
              </Button>
            ) : null}

            <div className="border-t border-line-soft pt-4">
              <div className="flex flex-wrap gap-2">
                {data.status === "PENDING_APPROVAL" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => run(() => startReviewAction({ id: data.id }), "Đã bắt đầu xem xét hồ sơ.")}
                  >
                    <Clock3 aria-hidden />
                    Bắt đầu xem xét
                  </Button>
                ) : null}
                {data.status !== "APPROVED" && data.status !== "REJECTED" ? (
                  <>
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => setPanel(panel === "approve" ? null : "approve")}
                    >
                      <CheckCircle2 aria-hidden />
                      Duyệt hồ sơ
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => setPanel(panel === "request" ? null : "request")}
                    >
                      <Send aria-hidden />
                      Yêu cầu bổ sung
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      disabled={busy}
                      onClick={() => setPanel(panel === "reject" ? null : "reject")}
                    >
                      <UserX aria-hidden />
                      Từ chối
                    </Button>
                  </>
                ) : null}
              </div>

              {panel === "approve" ? (
                <div className="mt-3 rounded-md border border-line bg-surface/50 p-3">
                  <p className="text-sm font-semibold text-ink">Duyệt và tạo tài khoản</p>
                  <p className="mt-1 text-caption text-body">
                    Hệ thống sẽ tạo tài khoản <strong>@{data.username}</strong> với mật khẩu người đăng ký đã đặt. Họ có
                    thể đăng nhập ngay sau khi hồ sơ được duyệt.
                  </p>
                  <Label htmlFor="approve-message" className="mt-3">
                    Lời nhắn (không bắt buộc)
                  </Label>
                  <Textarea
                    id="approve-message"
                    rows={3}
                    value={actionMessage}
                    maxLength={1_000}
                    onChange={(event) => setActionMessage(event.target.value)}
                    placeholder="Chào mừng bạn đến với team…"
                  />
                  <Button
                    type="button"
                    className="mt-3 w-full"
                    loading={busy}
                    onClick={() =>
                      run(
                        () => approveApplicationAction({ id: data.id, message: actionMessage }),
                        "Đã duyệt hồ sơ và tạo tài khoản.",
                      )
                    }
                  >
                    <Check aria-hidden />
                    Xác nhận duyệt
                  </Button>
                </div>
              ) : null}

              {panel === "request" ? (
                <div className="mt-3 rounded-md border border-line bg-surface/50 p-3">
                  <p className="text-sm font-semibold text-ink">Yêu cầu bổ sung thông tin</p>
                  <p className="mt-1 text-caption text-body">
                    Người đăng ký chỉ có thể sửa các mục được chọn, sau đó hồ sơ chuyển lại “Đang xem xét”.
                  </p>
                  <fieldset className="mt-3">
                    <legend className="mb-2 text-sm font-semibold text-ink">Thông tin cần bổ sung</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {APPLICATION_UPDATE_FIELDS.map((field) => (
                        <label key={field} className="flex items-center gap-2 text-sm text-body">
                          <input
                            type="checkbox"
                            className="size-4 accent-[var(--color-brand-strong)]"
                            checked={effectiveRequested.includes(field)}
                            onChange={() =>
                              setRequestedFields(
                                effectiveRequested.includes(field)
                                  ? effectiveRequested.filter((item) => item !== field)
                                  : [...effectiveRequested, field],
                              )
                            }
                          />
                          {APPLICATION_FIELD_LABEL[field]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <Label htmlFor="request-message" className="mt-3">
                    Nội dung cần bổ sung
                  </Label>
                  <Textarea
                    id="request-message"
                    rows={3}
                    value={actionMessage}
                    maxLength={1_000}
                    onChange={(event) => setActionMessage(event.target.value)}
                    placeholder="Ví dụ: Em gửi lại số Zalo đang dùng và bổ sung link sản phẩm đã làm."
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-3 w-full"
                    loading={busy}
                    onClick={() =>
                      run(
                        () =>
                          requestApplicationInfoAction({
                            id: data.id,
                            requestedFields: effectiveRequested,
                            message: actionMessage,
                          }),
                        "Đã gửi yêu cầu bổ sung.",
                      )
                    }
                  >
                    <Send aria-hidden />
                    Gửi yêu cầu
                  </Button>
                </div>
              ) : null}

              {panel === "reject" ? (
                <div className="mt-3 rounded-md border border-danger/20 bg-danger-tint/60 p-3">
                  <p className="text-sm font-semibold text-danger-ink">Từ chối hồ sơ</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {REJECT_REASONS.map((reason) => (
                      <Chip key={reason} active={actionMessage === reason} onClick={() => setActionMessage(reason)}>
                        {reason}
                      </Chip>
                    ))}
                  </div>
                  <Label htmlFor="reject-message" className="mt-3">
                    Lý do gửi người đăng ký
                  </Label>
                  <Textarea
                    id="reject-message"
                    rows={3}
                    value={actionMessage}
                    maxLength={1_000}
                    onChange={(event) => setActionMessage(event.target.value)}
                    placeholder="Nêu rõ lý do để người đăng ký hiểu và có thể thử lại sau."
                  />
                  <Button
                    type="button"
                    variant="danger"
                    className="mt-3 w-full"
                    loading={busy}
                    onClick={() =>
                      run(() => rejectApplicationAction({ id: data.id, message: actionMessage }), "Đã từ chối hồ sơ.")
                    }
                  >
                    <UserX aria-hidden />
                    Xác nhận từ chối
                  </Button>
                </div>
              ) : null}

              {error ? (
                <p role="alert" className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="border-t border-line-soft pt-4">
              <Label htmlFor="internal-note">Ghi chú nội bộ (người đăng ký không thấy)</Label>
              <Textarea
                id="internal-note"
                rows={3}
                value={noteValue}
                maxLength={2_000}
                onChange={(event) => setInternalNote(event.target.value)}
                placeholder="Ghi chú cho lần xem xét sau…"
              />
              <Button
                type="button"
                variant="secondary"
                className="mt-2"
                disabled={busy || noteValue === data.internalNote}
                onClick={() =>
                  run(() => updateApplicationNoteAction({ id: data.id, internalNote: noteValue }), "Đã lưu ghi chú.")
                }
              >
                <ClipboardCheck aria-hidden />
                Lưu ghi chú
              </Button>
            </div>

            <div className="border-t border-line-soft pt-4">
              <h3 className="text-sm font-semibold text-ink">Lịch sử xử lý</h3>
              <ol className="mt-3 flex flex-col gap-3 border-l border-line pl-4">
                {data.events.map((event) => (
                  <li key={event.id} className="relative text-sm">
                    <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand" aria-hidden />
                    <p className="font-medium text-ink">
                      {APPLICATION_STATUS_LABEL[event.toStatus]}
                      {event.actorName ? <span className="font-normal text-muted"> · {event.actorName}</span> : null}
                    </p>
                    {event.message ? <p className="mt-0.5 whitespace-pre-line text-body">{event.message}</p> : null}
                    <p className="mt-0.5 text-caption text-muted">{formatDateTime(event.createdAt)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-ink">{value}</dd>
    </div>
  );
}

function DetailText({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-caption font-semibold tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-1 text-sm whitespace-pre-line text-body">{value}</p>
    </div>
  );
}
