"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Inbox, LayoutTemplate, Plus, RefreshCw, Unlink } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { Label, Select } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { formatNumber, formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import {
  confirmChannelAction,
  listChannelsAction,
  listMembersForTemplatesAction,
  listMemberTemplatesAction,
  refreshTeamTemplatesAction,
  removeChannelAction,
  removeTemplateAction,
} from "../actions";
import { RefreshProgress } from "./refresh-progress";
import { StatCard } from "./stat-card";
import { SubmitLinksCard } from "./submit-links-card";
import { TemplateList, type TemplateItem } from "./template-list";
import { useRefreshTemplates } from "./use-refresh-templates";

type ChannelRow = Extract<Awaited<ReturnType<typeof listChannelsAction>>, { ok: true }>["data"][number];

export function AdminTemplates() {
  const queryClient = useQueryClient();
  const [viewing, setViewing] = useState<ChannelRow | null>(null);
  const [unbinding, setUnbinding] = useState<ChannelRow | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { progress, run, stop } = useRefreshTemplates(
    refreshTeamTemplatesAction,
    "Số liệu cả team vừa được cập nhật. Hãy thử lại sau 60 phút.",
  );
  const query = useQuery({
    queryKey: ["templates", "admin"],
    queryFn: async () => unwrap(await listChannelsAction({})),
  });
  const rows = query.data ?? [];
  const waiting = rows.filter((row) => !row.confirmedAt);
  const confirmed = rows.filter((row) => row.confirmedAt);
  const counted = confirmed.filter((row) => row.isActive);

  async function confirm(row: ChannelRow) {
    setConfirmingId(row.userId);
    try {
      const result = await confirmChannelAction({ userId: row.userId });
      if (result.ok) toast.success(`Đã xác nhận kênh của ${row.memberName}.`);
      else toast.error(result.error.message);
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    } catch {
      toast.error("Chưa xác nhận được kênh. Hãy thử lại.");
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Mẫu CapCut"
        description="Xác nhận kênh, xem mẫu và lượt xuất của từng creator."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Thêm mẫu hộ
            </Button>
            <Button disabled={progress !== null || counted.length === 0} onClick={() => void run()}>
              <RefreshCw aria-hidden />
              Cập nhật cả team
            </Button>
          </div>
        }
      />

      {progress ? <RefreshProgress progress={progress} onStop={stop} /> : null}

      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <QueryError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Inbox} text="Chưa có creator nào gửi mẫu." />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Tổng mẫu cả team" value={counted.reduce((sum, row) => sum + row.templates, 0)} />
            <StatCard label="Tổng lượt xuất cả team" value={counted.reduce((sum, row) => sum + row.usage, 0)} />
          </div>

          {waiting.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-h3 font-semibold text-ink">Chờ xác nhận ({waiting.length})</h2>
              <p className="text-sm text-body">
                Mở mẫu trên CapCut, xem đúng là kênh của creator đó rồi xác nhận. Chỉ cần làm một lần.
              </p>
              <ul className="flex flex-col gap-2">
                {waiting.map((row) => (
                  <li key={row.userId}>
                    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <MemberSummary row={row} />
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setViewing(row)}>
                          <ExternalLink aria-hidden />
                          Xem mẫu
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setUnbinding(row)}>
                          Từ chối
                        </Button>
                        <Button size="sm" loading={confirmingId === row.userId} onClick={() => void confirm(row)}>
                          <CheckCircle2 aria-hidden />
                          Xác nhận kênh
                        </Button>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {confirmed.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-h3 font-semibold text-ink">Creator ({confirmed.length})</h2>
              <ul className="flex flex-col gap-2">
                {confirmed.map((row) => (
                  <li key={row.userId}>
                    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <MemberSummary row={row} />
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <p className="text-sm text-body tabular-nums">
                          <strong className="font-semibold text-ink">{formatNumber(row.usage)}</strong> lượt xuất ·{" "}
                          {formatNumber(row.templates)} mẫu
                          {row.oldestSyncAt ? (
                            <span className="block text-caption text-muted">
                              Số cũ nhất: {formatRelative(row.oldestSyncAt)}
                            </span>
                          ) : null}
                        </p>
                        <div className="flex gap-2">
                          <Button variant="secondary" size="sm" onClick={() => setViewing(row)}>
                            <LayoutTemplate aria-hidden />
                            Xem mẫu
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Gỡ kênh của ${row.memberName}`}
                            onClick={() => setUnbinding(row)}
                          >
                            <Unlink aria-hidden />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <AddForMemberSheet open={adding} onOpenChange={setAdding} />

      <Sheet
        open={viewing !== null}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
        title={viewing ? `Mẫu của ${viewing.memberName}` : "Mẫu"}
        description={viewing ? `Kênh ${viewing.channelName}` : undefined}
      >
        {viewing ? <MemberTemplates userId={viewing.userId} /> : null}
      </Sheet>

      <ConfirmSheet
        open={unbinding !== null}
        onOpenChange={(open) => {
          if (!open) setUnbinding(null);
        }}
        title={unbinding?.confirmedAt ? "Gỡ kênh này?" : "Từ chối kênh này?"}
        description={`${unbinding?.submitted ?? 0} mẫu từ kênh ${unbinding?.channelName ?? ""} của ${unbinding?.memberName ?? ""} sẽ bị xóa khỏi web. Creator phải gửi lại link từ đầu.`}
        confirmLabel={unbinding?.confirmedAt ? "Gỡ kênh và xóa mẫu" : "Từ chối và xóa mẫu"}
        danger
        onConfirm={async () => {
          if (!unbinding) return { ok: false };
          const result = await removeChannelAction({ userId: unbinding.userId });
          if (!result.ok) return { ok: false, message: result.error.message };
          await queryClient.invalidateQueries({ queryKey: ["templates"] });
          return { ok: true };
        }}
      />
    </div>
  );
}

function MemberSummary({ row }: { row: ChannelRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={row.memberName} src={row.memberImage} size={40} />
      <div className="min-w-0">
        <p className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-ink">{row.memberName}</span>
          {row.isActive ? null : <Badge variant="neutral">Không xếp hạng</Badge>}
        </p>
        <p className="truncate text-sm text-body">Kênh {row.channelName}</p>
        <p className="truncate text-caption text-muted">
          {row.capcutId ? `CapCut ID đã khai: ${row.capcutId}` : "Chưa khai CapCut ID"}
          {row.confirmedAt ? "" : ` · ${formatNumber(row.submitted)} mẫu đã gửi`}
        </p>
      </div>
    </div>
  );
}

function MemberTemplates({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState<TemplateItem | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["templates", "member", userId],
    queryFn: async () => unwrap(await listMemberTemplatesAction({ userId })),
  });

  if (query.isPending) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (query.isError) return <QueryError message={query.error.message} onRetry={() => void query.refetch()} />;

  // Asked inside the same sheet: a second sheet on top would hide which list it belongs to.
  if (removing) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-body">
          Xóa <strong className="text-ink">{removing.title || "mẫu này"}</strong> khỏi danh sách của creator? Mẫu trên
          CapCut vẫn giữ nguyên.
        </p>
        <Button
          variant="danger"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const result = await removeTemplateAction({ id: removing.id });
              if (!result.ok) toast.error(result.error.message);
              else {
                setRemoving(null);
                await queryClient.invalidateQueries({ queryKey: ["templates"] });
              }
            } catch {
              toast.error("Chưa xóa được mẫu. Hãy thử lại.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Xóa mẫu
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => setRemoving(null)}>
          Quay lại danh sách
        </Button>
      </div>
    );
  }
  if (query.data.length === 0) return <EmptyState icon={LayoutTemplate} text="Creator này chưa có mẫu nào." />;
  return <TemplateList items={query.data} onRemove={setRemoving} />;
}

/** Admin picks a member, then pastes links for them. A member without a channel gets it confirmed at once. */
function AddForMemberSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [memberId, setMemberId] = useState("");
  const members = useQuery({
    queryKey: ["templates", "admin", "members"],
    queryFn: async () => unwrap(await listMembersForTemplatesAction({})),
    enabled: open,
  });
  const member = members.data?.find((item) => item.id === memberId);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Thêm mẫu hộ thành viên"
      description="Thành viên chưa có kênh thì kênh của link hợp lệ đầu tiên được gắn và xác nhận luôn."
    >
      <div className="flex flex-col gap-4">
        <div>
          <Label htmlFor="template-member">Thành viên</Label>
          <Select
            id="template-member"
            value={memberId}
            disabled={members.isPending}
            onChange={(event) => setMemberId(event.target.value)}
          >
            <option value="">{members.isPending ? "Đang tải…" : "Chọn thành viên"}</option>
            {(members.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} (@{item.username}){item.channelName ? ` · kênh ${item.channelName}` : " · chưa có kênh"}
              </option>
            ))}
          </Select>
          {members.isError ? (
            <p role="alert" className="mt-1.5 text-sm text-danger-ink">
              {members.error.message}
            </p>
          ) : null}
        </div>
        {member ? <SubmitLinksCard key={member.id} memberId={member.id} memberName={member.name} /> : null}
      </div>
    </Sheet>
  );
}
