"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatDateTime, formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { deleteDownloadsAction, getAllDownloads, purgeDownloadsAction } from "../actions";
import { DOWNLOAD_PURGE_DAYS } from "../schemas";
import { detectPlatformFromUrl, PLATFORM_LABEL, type DownloadKindLabel } from "../types";

const KIND_LABEL: Record<DownloadKindLabel, string> = {
  video: "Video",
  audio: "Âm thanh",
  image: "Ảnh",
};

type StatusFilter = "all" | "ok" | "failed";
type PurgeDays = (typeof DOWNLOAD_PURGE_DAYS)[number];

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "ok", label: "Thành công" },
  { value: "failed", label: "Lỗi" },
];

type Pending = { kind: "rows"; ids: string[] } | { kind: "purge"; days: PurgeDays } | null;

/** Team-wide download log for admins (docs/04-architecture.md §5, clean-up §12.3). Refreshes every minute. */
export function DownloadLog({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [purgeDays, setPurgeDays] = useState<PurgeDays>(30);
  const [pending, setPending] = useState<Pending>(null);
  const query = useQuery({
    queryKey: ["download-log"],
    queryFn: async () => unwrap(await getAllDownloads({})),
    refetchInterval: 60_000,
  });

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => {
    const ok = rows.filter((row) => row.status === "ok").length;
    return { all: rows.length, ok, failed: rows.length - ok };
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status === "ok" && row.status !== "ok") return false;
      if (status === "failed" && row.status === "ok") return false;
      if (!needle) return true;
      return [row.userName, row.username, row.title, row.sourceUrl]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(needle));
    });
  }, [rows, q, status]);

  // Rows that left the list (deleted or filtered away) drop out of the selection.
  const visibleSelected = filtered.filter((row) => selected.has(row.id)).map((row) => row.id);
  const allVisibleSelected = filtered.length > 0 && visibleSelected.length === filtered.length;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function confirmPending() {
    if (!pending) return { ok: true };
    const result =
      pending.kind === "rows"
        ? await deleteDownloadsAction({ ids: pending.ids })
        : await purgeDownloadsAction({ olderThanDays: pending.days });
    if (!result.ok) return { ok: false, message: result.error.message };
    toast.success(
      result.data.removed > 0
        ? `Đã xóa ${formatNumber(result.data.removed)} dòng nhật ký.`
        : "Không có dòng nào để xóa.",
    );
    setSelected(new Set());
    await queryClient.invalidateQueries({ queryKey: ["download-log"] });
    return { ok: true };
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Nhật ký tải"
        description={
          rows.length > 0
            ? `${formatNumber(rows.length)} lượt tải gần nhất · ${formatNumber(counts.ok)} thành công · ${formatNumber(counts.failed)} lỗi`
            : "100 lượt tải gần nhất của cả team."
        }
      />

      {canManage ? (
        <Card className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor="purge-days" className="text-sm font-semibold text-ink">
              Dọn nhật ký cũ
            </label>
            <Select
              id="purge-days"
              value={purgeDays}
              onChange={(event) => setPurgeDays(Number(event.target.value) as PurgeDays)}
            >
              {DOWNLOAD_PURGE_DAYS.map((days) => (
                <option key={days} value={days}>
                  Cũ hơn {days} ngày
                </option>
              ))}
            </Select>
          </div>
          <Button variant="secondary" onClick={() => setPending({ kind: "purge", days: purgeDays })}>
            <Trash2 aria-hidden /> Xóa nhật ký cũ
          </Button>
        </Card>
      ) : null}

      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Download} text="Chưa có lượt tải nào." />
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-card p-3.5 shadow-card">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo thành viên, tiêu đề hoặc link"
                aria-label="Tìm lượt tải"
                className="rounded-full pl-11"
              />
            </div>

            <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((f) => (
                <Chip key={f.value} active={status === f.value} onClick={() => setStatus(f.value)}>
                  {f.label}
                  <span className={status === f.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>
                    {counts[f.value]}
                  </span>
                </Chip>
              ))}
            </div>

            {canManage && filtered.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex min-h-11 items-center gap-2 text-sm text-body">
                  <input
                    type="checkbox"
                    className="size-5 accent-brand"
                    checked={allVisibleSelected}
                    onChange={() =>
                      setSelected(allVisibleSelected ? new Set() : new Set(filtered.map((row) => row.id)))
                    }
                  />
                  Chọn tất cả ({filtered.length})
                </label>
                {visibleSelected.length > 0 ? (
                  <Button variant="danger" size="sm" onClick={() => setPending({ kind: "rows", ids: visibleSelected })}>
                    <Trash2 aria-hidden /> Xóa {visibleSelected.length} dòng đã chọn
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={Download} text="Không có lượt tải nào khớp." />
            </Card>
          ) : (
            <Card className="p-0">
              <ul className="divide-y divide-line">
                {filtered.map((row) => {
                  const kind = row.kind as DownloadKindLabel;
                  const platform = detectPlatformFromUrl(row.sourceUrl);
                  const label = row.title || row.sourceUrl;
                  return (
                    <li key={row.id} className="flex items-start gap-3 px-4 py-3">
                      {canManage ? (
                        <input
                          type="checkbox"
                          aria-label={`Chọn lượt tải ${label}`}
                          className="mt-2 size-5 shrink-0 accent-brand"
                          checked={selected.has(row.id)}
                          onChange={() => toggle(row.id)}
                        />
                      ) : null}
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xs bg-surface text-ink">
                        <Download className="size-4" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-semibold text-ink">{row.userName}</span>
                          <Badge variant={row.status === "ok" ? "success" : "danger"}>
                            {row.status === "ok" ? (KIND_LABEL[kind] ?? row.kind) : "Lỗi"}
                          </Badge>
                        </div>
                        <p className="truncate text-sm text-body">{label}</p>
                        <p className="text-caption text-muted">
                          @{row.username} · {PLATFORM_LABEL[platform]} · {formatDateTime(row.createdAt)}
                          {row.error ? ` · ${row.error}` : ""}
                        </p>
                      </div>
                      {canManage ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Xóa lượt tải ${label}`}
                          onClick={() => setPending({ kind: "rows", ids: [row.id] })}
                        >
                          <Trash2 className="text-muted" aria-hidden />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </>
      )}

      <ConfirmSheet
        open={pending !== null}
        onOpenChange={(open) => (open ? null : setPending(null))}
        title={
          pending?.kind === "purge"
            ? `Xóa nhật ký cũ hơn ${pending.days} ngày?`
            : `Xóa ${pending?.kind === "rows" ? pending.ids.length : 0} dòng nhật ký?`
        }
        description="Chỉ xóa dòng ghi lại lượt tải, không ảnh hưởng tới tài khoản thành viên. Không khôi phục lại được."
        confirmLabel="Xóa vĩnh viễn"
        danger
        onConfirm={confirmPending}
      />
    </div>
  );
}
