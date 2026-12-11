"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Flag, Inbox } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listReportsAction, resolveReportAction } from "../actions";
import { REPORT_STATUS_LABEL, REPORT_TARGET_LABEL } from "../schemas";

type StatusFilter = "all" | "open" | "resolved";
type ReportRow = Extract<Awaited<ReturnType<typeof listReportsAction>>, { ok: true }>["data"][number];

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "open", label: "Chờ xử lý" },
  { value: "resolved", label: "Đã xử lý" },
];

export function AdminReportList() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selected, setSelected] = useState<ReportRow | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["reports-admin"],
    queryFn: async () => unwrap(await listReportsAction({ status: "all" })),
  });
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(
    () => ({
      all: rows.length,
      open: rows.filter((row) => row.status === "open").length,
      resolved: rows.filter((row) => row.status === "resolved").length,
    }),
    [rows],
  );
  const filtered = useMemo(
    () => (filter === "all" ? rows : rows.filter((row) => row.status === filter)),
    [rows, filter],
  );

  async function resolve() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const result = await resolveReportAction({ id: selected.id, resolutionNote: note });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      toast.success("Đã đánh dấu báo lỗi là đã xử lý.");
      setSelected(null);
      setNote("");
      await queryClient.invalidateQueries({ queryKey: ["reports-admin"] });
    } catch {
      setError("Không xử lý được báo lỗi. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Báo lỗi nội dung"
        description={
          rows.length > 0
            ? `${counts.open} báo lỗi đang chờ · ${counts.resolved} đã xử lý`
            : "Phản hồi của thành viên về nội dung trong thư viện."
        }
      />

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
          <EmptyState icon={Inbox} text="Chưa có báo lỗi nào." />
        </Card>
      ) : (
        <>
          <div role="group" aria-label="Lọc báo lỗi" className="flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <Chip key={item.value} active={filter === item.value} onClick={() => setFilter(item.value)}>
                {item.label}
                <span className={filter === item.value ? "ml-1.5 text-white/75" : "ml-1.5 text-muted"}>
                  {counts[item.value]}
                </span>
              </Chip>
            ))}
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={Inbox} text="Không có báo lỗi nào trong mục này." />
            </Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((row) => (
                <li key={row.id}>
                  <Card className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={row.status === "open" ? "warning" : "success"}>
                            {row.status === "open" ? <Flag aria-hidden /> : <CheckCircle2 aria-hidden />}
                            {REPORT_STATUS_LABEL[row.status]}
                          </Badge>
                          <Badge variant="neutral">{REPORT_TARGET_LABEL[row.targetType]}</Badge>
                        </div>
                        <p className="truncate text-sm font-semibold text-ink">
                          {row.targetHref.startsWith("/") ? (
                            <Link href={row.targetHref as Route} className="hover:underline">
                              {row.targetTitle}
                            </Link>
                          ) : (
                            row.targetTitle
                          )}
                        </p>
                        <p className="text-caption text-muted">
                          {row.reporterName}
                          {row.reporterUsername ? ` (@${row.reporterUsername})` : ""} · {formatRelative(row.createdAt)}
                        </p>
                      </div>
                      {row.status === "open" ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSelected(row);
                            setNote("");
                            setError(null);
                          }}
                        >
                          <CheckCircle2 aria-hidden />
                          Đã xử lý
                        </Button>
                      ) : null}
                    </div>
                    <p className="rounded-md bg-surface/70 px-3 py-2 text-sm whitespace-pre-line text-body">
                      {row.message}
                    </p>
                    {row.status === "resolved" ? (
                      <p className="text-caption text-muted">
                        Xử lý {row.resolvedAt ? formatRelative(row.resolvedAt) : ""}
                        {row.resolutionNote ? ` · ${row.resolutionNote}` : ""}
                      </p>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!busy && !open) setSelected(null);
        }}
        title="Đánh dấu đã xử lý"
        description={selected ? selected.targetTitle : undefined}
      >
        <div className="flex flex-col gap-3">
          <label htmlFor="resolution-note" className="text-sm font-semibold text-ink">
            Ghi chú xử lý (không bắt buộc)
          </label>
          <Textarea
            id="resolution-note"
            rows={4}
            value={note}
            maxLength={500}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ví dụ: Đã thay link video mới, cảm ơn bạn đã báo."
          />
          {error ? (
            <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
              {error}
            </p>
          ) : null}
          <Button type="button" className="w-full" loading={busy} onClick={resolve}>
            <CheckCircle2 aria-hidden />
            Xác nhận đã xử lý
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
