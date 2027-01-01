"use client";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { Progress } from "@/components/ui/progress";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatBytes, formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { deleteServiceRecordAction, getSystemOverviewAction } from "../actions";
import type { Level } from "../levels";
import type { ServiceRecordInput } from "../schemas";
import type { Capacity, StoredData, TrackedService } from "../service";
import { ServiceSheet } from "./service-sheet";

const LEVEL_BADGE: Record<Level, ComponentProps<typeof Badge>["variant"]> = {
  ok: "success",
  warning: "warning",
  danger: "danger",
  unknown: "neutral",
};
const BACKUP: Record<StoredData["backup"], { label: string; variant: ComponentProps<typeof Badge>["variant"] }> = {
  yes: { label: "Đã có bản sao", variant: "success" },
  old: { label: "Bản sao đã cũ", variant: "warning" },
  no: { label: "Chưa có bản sao", variant: "warning" },
  skip: { label: "Không cần", variant: "neutral" },
};
const EMPTY: ServiceRecordInput = { name: "", purpose: "", expiresAt: "", renewUrl: "", note: "" };

function CapacityCard({ item }: { item: Capacity }) {
  const percent = item.used === null || item.limit <= 0 ? null : Math.round((item.used / item.limit) * 100);
  return (
    <Card className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{item.label}</h3>
        <Badge variant={LEVEL_BADGE[item.level]}>{percent === null ? "Không lấy được" : `${percent}%`}</Badge>
      </div>
      {percent !== null && item.used !== null ? (
        <>
          <Progress value={percent} label={item.label} />
          <p className="text-sm text-body">
            Đã dùng {formatBytes(item.used)} / {formatBytes(item.limit)} ·{" "}
            <span className="font-semibold text-ink">còn {formatBytes(item.limit - item.used)}</span>
          </p>
        </>
      ) : null}
      <p className="text-caption text-muted">{item.hint}</p>
    </Card>
  );
}

function DataRow({ item }: { item: StoredData }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{item.label}</p>
        <p className="text-caption text-muted">
          {item.place}
          {item.count === null ? "" : ` · ${formatNumber(item.count)} file`} · {formatBytes(item.bytes)}
        </p>
      </div>
      <Badge variant={BACKUP[item.backup].variant}>{BACKUP[item.backup].label}</Badge>
    </li>
  );
}

function ServiceRow({ item, onEdit, onDelete }: { item: TrackedService; onEdit: () => void; onDelete: () => void }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-ink">{item.name}</p>
          <Badge variant={LEVEL_BADGE[item.level]}>{item.status}</Badge>
        </div>
        <p className="text-caption text-muted">
          {[item.purpose, item.expiresAt ? `hết hạn ${formatDate(item.expiresAt)}` : ""].filter(Boolean).join(" · ")}
        </p>
        {item.note ? <p className="text-caption whitespace-pre-line text-muted">{item.note}</p> : null}
      </div>
      {item.renewUrl || item.id ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          {item.renewUrl ? (
            <Button asChild variant="secondary" size="sm">
              <a href={item.renewUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden /> {item.expiresAt || item.id ? "Gia hạn" : "Mở trang"}
              </a>
            </Button>
          ) : null}
          {item.id ? (
            <>
              <Button type="button" variant="secondary" size="sm" onClick={onEdit}>
                <Pencil aria-hidden /> Sửa
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={onDelete} aria-label={`Xóa ${item.name}`}>
                <Trash2 aria-hidden />
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** Where data lives, how full it is and what expires next (docs/01-scope.md §16). */
export function SystemOverview() {
  const [editing, setEditing] = useState<{ id: string | null; initial: ServiceRecordInput } | null>(null);
  const [removing, setRemoving] = useState<TrackedService | null>(null);
  const overview = useQuery({
    queryKey: ["system-overview"],
    queryFn: async () => unwrap(await getSystemOverviewAction({})),
  });
  const reload = () => void overview.refetch();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Hệ thống & dữ liệu"
        description="Dữ liệu nằm ở đâu, còn bao nhiêu chỗ và dịch vụ nào sắp hết hạn."
        action={
          <Button type="button" variant="secondary" loading={overview.isFetching} onClick={reload}>
            <RotateCcw aria-hidden /> Kiểm tra lại
          </Button>
        }
      />

      {overview.isPending ? (
        <Skeleton className="h-96 w-full rounded-lg" />
      ) : overview.isError ? (
        <QueryError message={overview.error.message} onRetry={reload} />
      ) : (
        <>
          <section aria-labelledby="system-capacity" className="flex flex-col gap-2.5">
            <h2 id="system-capacity" className="text-h3 font-semibold text-ink">
              Dung lượng
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {overview.data.capacity.map((item) => (
                <CapacityCard key={item.label} item={item} />
              ))}
            </div>
          </section>

          <section aria-labelledby="system-services" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="system-services" className="text-h3 font-semibold text-ink">
                Dịch vụ và ngày hết hạn
              </h2>
              <Button type="button" size="sm" onClick={() => setEditing({ id: null, initial: EMPTY })}>
                <Plus aria-hidden /> Thêm
              </Button>
            </div>
            <Card className="p-0">
              <ul className="divide-y divide-line">
                {overview.data.services.map((item) => (
                  <ServiceRow
                    key={item.id ?? item.name}
                    item={item}
                    onEdit={() =>
                      setEditing({
                        id: item.id,
                        initial: {
                          name: item.name,
                          purpose: item.purpose,
                          expiresAt: item.expiresAt ?? "",
                          renewUrl: item.renewUrl,
                          note: item.note,
                        },
                      })
                    }
                    onDelete={() => setRemoving(item)}
                  />
                ))}
              </ul>
            </Card>
          </section>

          <section aria-labelledby="system-data" className="flex flex-col gap-2.5">
            <h2 id="system-data" className="text-h3 font-semibold text-ink">
              Dữ liệu lưu ở đâu
            </h2>
            <Card className="p-0">
              <ul className="divide-y divide-line">
                {overview.data.data.map((item) => (
                  <DataRow key={item.label} item={item} />
                ))}
              </ul>
            </Card>
            <p className="text-sm text-body">
              {overview.data.backup
                ? `Sao lưu gần nhất: ${formatDateTime(overview.data.backup.at)} · ${
                    overview.data.backup.ok ? "thành công" : `lỗi: ${overview.data.backup.message}`
                  } · database ${formatBytes(overview.data.backup.databaseBytes)}, ${formatNumber(overview.data.backup.fileCount)} file.`
                : "Chưa ghi nhận lần sao lưu nào."}
            </p>
          </section>

          <p className="text-caption text-muted">Kiểm tra lúc {formatDateTime(overview.data.checkedAt)}</p>
        </>
      )}

      {editing ? (
        <ServiceSheet id={editing.id} initial={editing.initial} onClose={() => setEditing(null)} onSaved={reload} />
      ) : null}
      <ConfirmSheet
        open={removing !== null}
        onOpenChange={(open) => (open ? null : setRemoving(null))}
        title="Xóa dịch vụ này?"
        description={`Web sẽ không theo dõi ngày hết hạn của "${removing?.name ?? ""}" nữa. Dịch vụ thật không bị ảnh hưởng.`}
        confirmLabel="Xóa"
        danger
        onConfirm={async () => {
          if (!removing?.id) return { ok: true };
          const result = await deleteServiceRecordAction({ id: removing.id });
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success("Đã xóa.");
          reload();
          return { ok: true };
        }}
      />
    </div>
  );
}
