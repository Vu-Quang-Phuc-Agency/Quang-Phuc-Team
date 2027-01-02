"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ExternalLink,
  History,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Smartphone,
  Search,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { Chip, ChipRow } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { categoryFilterOptions, categoryLabel, matchesCategory, type CategoryFilter } from "@/lib/categories";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import {
  addTrendAction,
  deleteTrendAction,
  getCapcutScanStateAction,
  getTrendScanStatusAction,
  listTrendQueueAction,
  requestCapcutScanAction,
  runTrendScanAction,
  setTrendPinAction,
  setTrendStatusAction,
} from "../actions";
import { addTrendSchema, TREND_TYPES } from "../schemas";
import type { z } from "zod";
import { CAPCUT_APP_SOURCE } from "../schemas";
import type { CapcutScanState } from "../capcut-agent";
import { TrendCleanupCard } from "./trend-cleanup-card";
import { TrendEditSheet, type EditableTrend } from "./trend-edit-sheet";
import { TikTokScanConfigCard } from "./tiktok-scan-config-card";
import { useTrendCategories } from "./use-trend-categories";

type Status = "pending" | "published" | "rejected";
type TypeFilter = "all" | (typeof TREND_TYPES)[number];
type FormValues = z.input<typeof addTrendSchema>;

const TABS = [
  { value: "pending", label: "Chờ duyệt" },
  { value: "published", label: "Đã đăng" },
  { value: "rejected", label: "Đã bỏ" },
] as const satisfies readonly { value: Status; label: string }[];

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "capcut_edit", label: "Edit CapCut" },
  { value: "sound", label: "Nhạc" },
];

export function TrendQueue({ categoryManager }: { categoryManager?: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("pending");
  const [type, setType] = useState<TypeFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [editing, setEditing] = useState<EditableTrend | null>(null);
  const categories = useTrendCategories();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const query = useQuery({
    queryKey: ["trend-queue", status],
    queryFn: async () => unwrap(await listTrendQueueAction({ status })),
  });
  const scanStatus = useQuery({
    queryKey: ["trend-scan-status"],
    queryFn: async () => unwrap(await getTrendScanStatusAction({})),
  });
  const [requesting, setRequesting] = useState(false);
  const capcut = useQuery({
    queryKey: ["capcut-scan-state"],
    queryFn: async () => unwrap(await getCapcutScanStateAction({})),
    // Poll only while a scan runs: idle polling would keep the database awake (docs/04-architecture.md §6).
    refetchInterval: (q) => (isActiveJob(q.state.data?.job?.status) ? 3_000 : false),
  });
  const capcutJob = capcut.data?.job ?? null;
  const capcutBusy = requesting || isActiveJob(capcutJob?.status);

  // Tell the admin once when a scan they are watching ends.
  const lastJob = useRef<{ id: string; status: string } | null>(null);
  useEffect(() => {
    if (!capcutJob) return;
    const previous = lastJob.current;
    lastJob.current = { id: capcutJob.id, status: capcutJob.status };
    if (!previous || previous.id !== capcutJob.id || !isActiveJob(previous.status)) return;
    if (capcutJob.status === "done") {
      toast.success(capcutJob.message ?? "Đã quét xong mẫu CapCut.");
      void queryClient.invalidateQueries({ queryKey: ["trend-queue"] });
      void queryClient.invalidateQueries({ queryKey: ["trend-scan-status"] });
    } else if (capcutJob.status === "failed") {
      toast.error(capcutJob.message ?? "Quét CapCut không thành công.");
    }
  }, [capcutJob, queryClient]);

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const categoryOptions = useMemo(
    () => categoryFilterOptions(categories, rows, { hideEmpty: false, allLabel: "Mọi danh mục" }),
    [categories, rows],
  );
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (type !== "all" && row.type !== type) return false;
      if (!matchesCategory(categories, row.categoryId, category)) return false;
      if (!needle) return true;
      return (row.title ?? "").toLowerCase().includes(needle) || (row.author ?? "").toLowerCase().includes(needle);
    });
  }, [rows, q, type, category, categories]);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["trend-queue"] });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Duyệt xu hướng"
        description="Duyệt trend trước khi thành viên thấy."
        action={
          <>
            {categoryManager}
            <Button
              variant="secondary"
              loading={capcutBusy}
              onClick={async () => {
                setRequesting(true);
                try {
                  const result = await requestCapcutScanAction({});
                  if (!result.ok) {
                    toast.error(result.error.message);
                    void capcut.refetch();
                    return;
                  }
                  lastJob.current = { id: result.data.id, status: result.data.status };
                  toast.info(`Đã gửi lệnh tới máy quét: quét khoảng ${result.data.limit} mẫu CapCut.`);
                  await capcut.refetch();
                } catch {
                  toast.error("Không gửi được lệnh quét. Vui lòng thử lại.");
                } finally {
                  setRequesting(false);
                }
              }}
            >
              <Smartphone aria-hidden />
              Quét CapCut
            </Button>
            <Button
              variant="secondary"
              loading={scanning}
              onClick={async () => {
                setScanning(true);
                try {
                  const result = await runTrendScanAction({});
                  if (!result.ok) {
                    toast.error(result.error.message);
                    return;
                  }
                  if (result.data.length === 0) {
                    toast.info("Chưa có nguồn tự động nào được bật.");
                    return;
                  }
                  const created = result.data.reduce((total, item) => total + item.created, 0);
                  const found = result.data.reduce((total, item) => total + item.found, 0);
                  toast.success(`Tìm thấy ${found} trend, ${created} trend mới đã đăng.`);
                  const failed = result.data.filter((item) => !item.ok);
                  if (failed.length > 0)
                    toast.error(failed.map((item) => `${item.source}: ${item.error ?? "lỗi"}`).join(" · "), {
                      duration: 10_000,
                    });
                  refresh();
                  void queryClient.invalidateQueries({ queryKey: ["trend-scan-status"] });
                } catch {
                  toast.error("Không quét được. Vui lòng thử lại.");
                } finally {
                  setScanning(false);
                }
              }}
            >
              <RefreshCw aria-hidden />
              Quét TikTok
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Thêm trend
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 rounded-lg border border-line bg-card p-3.5 shadow-card">
        <SegmentedControl options={TABS} value={status} onChange={setStatus} label="Trạng thái trend" />
        {!query.isPending && !query.isError && rows.length > 0 ? (
          <>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo tiêu đề hoặc tác giả"
                aria-label="Tìm trend"
                className="rounded-full pl-11"
              />
            </div>
            <ChipRow label="Lọc theo loại trend">
              {TYPE_FILTERS.map((f) => (
                <Chip key={f.value} active={type === f.value} onClick={() => setType(f.value)}>
                  {f.label}
                </Chip>
              ))}
            </ChipRow>
            <ChipRow label="Lọc theo danh mục">
              {categoryOptions.map((f) => (
                <Chip key={f.value} active={category === f.value} onClick={() => setCategory(f.value)}>
                  {f.label}
                  <span className={category === f.value ? "ml-1.5 text-night/60" : "ml-1.5 text-muted"}>{f.count}</span>
                </Chip>
              ))}
            </ChipRow>
          </>
        ) : null}
      </div>

      {query.isPending ? (
        <Skeleton className="h-40 w-full rounded-md" />
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={TrendingUp} text="Không có trend nào ở mục này." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={TrendingUp} text="Không có trend nào phù hợp." />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((t) => (
            <li key={t.id}>
              <Card className="flex gap-3">
                <div className="flex aspect-[9/16] w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface">
                  {t.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote thumbnail or our own file route
                    <img src={t.cover} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                  ) : (
                    <TrendingUp className="size-5 text-muted" aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold text-ink">{t.title || "Không có tiêu đề"}</p>
                  <p className="mt-1 truncate text-caption text-muted">
                    {t.type === "sound" ? "Nhạc" : "Edit CapCut"} · {t.author ? `@${t.author}` : "—"} ·{" "}
                    {t.source === "manual"
                      ? `thêm bởi ${t.addedByName ?? "?"}`
                      : t.source === "member_suggest"
                        ? `gợi ý bởi ${t.addedByName ?? "?"}`
                        : t.source === CAPCUT_APP_SOURCE
                          ? "từ app CapCut"
                          : t.source === "tiktok-vn-sounds"
                            ? "tự gom nhạc"
                            : t.source}
                  </p>
                  <p className="text-caption text-muted">
                    {categoryLabel(categories, t.categoryId)} · {formatRelative(t.firstSeenAt)} ·{" "}
                    {Math.round(t.heatScore)} điểm nóng
                  </p>
                  {t.note ? <p className="mt-1 line-clamp-2 text-caption text-body">{t.note}</p> : null}
                  {t.isPinned ? (
                    <Badge variant="brand" className="mt-1">
                      <Pin aria-hidden /> Đã ghim
                    </Badge>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="secondary">
                      <a href={t.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink aria-hidden />
                        Xem
                      </a>
                    </Button>
                    {status !== "published" ? (
                      <Button
                        size="sm"
                        onClick={async () => {
                          const r = await setTrendStatusAction({ id: t.id, status: "published" });
                          if (r.ok) {
                            toast.success("Đã đăng trend.");
                            refresh();
                          } else toast.error(r.error.message);
                        }}
                      >
                        <Check aria-hidden /> Đăng
                      </Button>
                    ) : null}
                    {status !== "rejected" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const r = await setTrendStatusAction({ id: t.id, status: "rejected" });
                          if (r.ok) refresh();
                          else toast.error(r.error.message);
                        }}
                      >
                        <X aria-hidden /> Bỏ
                      </Button>
                    ) : null}
                    {status === "published" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const r = await setTrendPinAction({ id: t.id, pinned: !t.isPinned });
                          if (r.ok) refresh();
                          else toast.error(r.error.message);
                        }}
                      >
                        {t.isPinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
                        {t.isPinned ? "Bỏ ghim" : "Ghim"}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setEditing({
                          id: t.id,
                          title: t.title,
                          note: t.note,
                          categoryId: t.categoryId,
                          coverUrl: t.coverUrl,
                          coverFileId: t.coverFileId,
                        })
                      }
                    >
                      <Pencil aria-hidden /> Sửa
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger-ink hover:bg-danger-tint"
                      onClick={() => setDeleteTarget({ id: t.id, title: t.title })}
                    >
                      <Trash2 aria-hidden /> Xóa
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <TikTokScanConfigCard />

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted" aria-hidden />
            <h2 className="text-h3 font-semibold text-ink">Tình trạng nguồn</h2>
          </div>
          {scanStatus.data?.autoScanEnabled ? <Badge variant="brand">Tự quét 08:00 &amp; 20:00</Badge> : null}
        </div>
        {capcut.data ? <CapcutStationRow state={capcut.data} /> : null}
        {scanStatus.isPending ? (
          <Skeleton className="h-12 w-full rounded-md" />
        ) : scanStatus.isError ? (
          <p role="alert" className="text-sm text-danger-ink">
            {scanStatus.error.message}
          </p>
        ) : scanStatus.data.sources.length === 0 ? (
          <p className="text-sm text-muted">
            Chưa có nguồn tự động nào được bật. Trend thêm tay và quét thủ công vẫn dùng bình thường.
          </p>
        ) : scanStatus.data.runs.length === 0 ? (
          <p className="text-sm text-muted">Chưa có lần quét nào. Bấm &quot;Quét TikTok&quot; để chạy thử.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {scanStatus.data.runs.map((run) => (
              <li key={run.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{run.source}</p>
                  <p className="text-caption text-muted">
                    {formatRelative(run.startedAt)}
                    {run.ok ? ` · thêm ${run.newCount ?? 0}/${run.foundCount ?? 0}` : ""}
                  </p>
                </div>
                <Badge variant={run.ok ? "success" : "danger"}>{run.ok ? "OK" : "Lỗi"}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <TrendCleanupCard />

      <TrendEditSheet trend={editing} onClose={() => setEditing(null)} />

      <ConfirmSheet
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Xóa trend"
        description={
          deleteTarget
            ? `Xóa vĩnh viễn “${deleteTarget.title || "trend này"}” khỏi hàng chờ, feed và danh sách đã lưu?`
            : ""
        }
        confirmLabel="Xóa trend"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return { ok: true };
          const result = await deleteTrendAction({ id: deleteTarget.id });
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success("Đã xóa trend.");
          refresh();
          return { ok: true };
        }}
      />

      <Sheet
        open={adding}
        onOpenChange={setAdding}
        title="Thêm trend"
        description="Dán link TikTok để thêm thủ công. Video CapCut VN được quét tự động."
      >
        <AddTrendForm
          onDone={async () => {
            setAdding(false);
            await queryClient.invalidateQueries({ queryKey: ["trend-queue"] });
          }}
        />
      </Sheet>
    </div>
  );
}

function AddTrendForm({ onDone }: { onDone: () => Promise<void> }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(addTrendSchema),
    defaultValues: { url: "", type: TREND_TYPES[0], note: "", publishNow: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await addTrendAction(values);
    if (!result.ok) {
      const fields = result.error.fields ?? {};
      for (const [name, message] of Object.entries(fields)) setError(name as keyof FormValues, { message });
      if (Object.keys(fields).length === 0) toast.error(result.error.message);
      return;
    }
    toast.success("Đã thêm trend.");
    await onDone();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="trend-url">Link TikTok</Label>
        <Input
          id="trend-url"
          inputMode="url"
          autoCapitalize="none"
          placeholder="https://www.tiktok.com/@..."
          {...register("url")}
          aria-invalid={Boolean(errors.url)}
          aria-describedby={errors.url ? "trend-url-error" : undefined}
        />
        <FieldError id="trend-url-error">{errors.url?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="trend-type">Loại</Label>
        <Select id="trend-type" {...register("type")}>
          <option value="capcut_edit">Edit CapCut</option>
          <option value="sound">Nhạc</option>
        </Select>
      </div>
      <div>
        <Label htmlFor="trend-note">Ghi chú cách làm (không bắt buộc)</Label>
        <Textarea
          id="trend-note"
          rows={2}
          {...register("note")}
          aria-invalid={Boolean(errors.note)}
          aria-describedby={errors.note ? "trend-note-error" : undefined}
        />
        <FieldError id="trend-note-error">{errors.note?.message}</FieldError>
      </div>
      <label className="flex min-h-11 items-center gap-3 rounded-md bg-surface/60 px-3 text-sm font-medium text-ink">
        <input type="checkbox" className="size-5 accent-brand-ink" {...register("publishNow")} />
        Đăng ngay (không cần duyệt)
      </label>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Thêm trend
      </Button>
    </form>
  );
}

function isActiveJob(status: string | undefined) {
  return status === "queued" || status === "running";
}

/** Scan station on the BlueStacks PC: is it on, is BlueStacks open, how did the last scan go. */
function CapcutStationRow({ state }: { state: CapcutScanState }) {
  const { agent, job } = state;
  const badge = isActiveJob(job?.status)
    ? { variant: "brand" as const, text: job?.status === "queued" ? "Đang gửi lệnh" : "Đang quét" }
    : !agent.online
      ? { variant: "neutral" as const, text: "Trạm chưa bật" }
      : !agent.bluestacks
        ? { variant: "warning" as const, text: "BlueStacks chưa mở" }
        : { variant: "success" as const, text: "Sẵn sàng" };
  const detail =
    job && !isActiveJob(job.status) && job.finishedAt
      ? `Lần quét gần nhất ${formatRelative(new Date(job.finishedAt))}: ${job.message ?? ""}`
      : agent.online && agent.bluestacks && !agent.capcut
        ? "CapCut chưa mở — trạm sẽ tự mở khi quét."
        : "Quét CapCut cần trạm quét và BlueStacks đang mở trên máy quét.";
  return (
    <div className="flex items-center gap-3 rounded-md bg-surface px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">Trạm quét CapCut (BlueStacks)</p>
        <p className="line-clamp-2 text-caption text-muted">{detail}</p>
      </div>
      <Badge variant={badge.variant}>{badge.text}</Badge>
    </div>
  );
}
