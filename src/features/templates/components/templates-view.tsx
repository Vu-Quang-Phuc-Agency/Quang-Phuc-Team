"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, LayoutTemplate, RefreshCw } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { unwrap } from "@/lib/result";
import { getMyTemplatesAction, refreshMyTemplatesAction, removeMyTemplateAction } from "../actions";
import { Ranking } from "./ranking";
import { RefreshProgress } from "./refresh-progress";
import { StatCard } from "./stat-card";
import { SubmitLinksCard } from "./submit-links-card";
import { TemplateList, type TemplateItem } from "./template-list";
import { useRefreshTemplates } from "./use-refresh-templates";

const TABS = [
  { value: "mine", label: "Mẫu của tôi" },
  { value: "ranking", label: "Xếp hạng" },
] as const;

export function TemplatesView({ userId }: { userId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>("mine");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Mẫu CapCut" description="Gửi link mẫu của bạn để tính tổng mẫu và lượt xuất." />
      <SegmentedControl options={TABS} value={tab} onChange={setTab} label="Chọn mục" className="sm:max-w-sm" />
      {/* Kept mounted: a running refresh or a half-typed list survives switching tabs. */}
      <div className={tab === "mine" ? "flex flex-col gap-4" : "hidden"}>
        <MyTemplates />
      </div>
      {tab === "ranking" ? <Ranking myId={userId} /> : null}
    </div>
  );
}

function MyTemplates() {
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState<TemplateItem | null>(null);
  const { progress, run, stop } = useRefreshTemplates(
    refreshMyTemplatesAction,
    "Số liệu vừa được cập nhật. Hãy thử lại sau 15 phút.",
  );
  const query = useQuery({
    queryKey: ["templates", "mine"],
    queryFn: async () => unwrap(await getMyTemplatesAction({})),
  });

  return (
    <>
      <SubmitLinksCard />
      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <QueryError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.data.channel && !query.data.channel.confirmed ? (
            <Card className="flex items-start gap-3 bg-warning-tint">
              <Clock3 className="mt-0.5 size-5 shrink-0 text-warning-ink" aria-hidden />
              <div className="text-sm">
                <p className="font-semibold text-ink">Kênh {query.data.channel.name} đang chờ xác nhận</p>
                <p className="mt-0.5 text-body">
                  Bạn vẫn gửi thêm mẫu được. Tổng và xếp hạng sẽ được tính sau khi quản trị viên xác nhận kênh.
                </p>
              </div>
            </Card>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Tổng mẫu được tính" value={query.data.totals.templates} />
            <StatCard label="Tổng lượt xuất" value={query.data.totals.usage} />
          </div>

          {progress ? <RefreshProgress progress={progress} onStop={stop} /> : null}

          <Card>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-h3 font-semibold text-ink">Mẫu đã gửi</h2>
                {query.data.channel ? (
                  <p className="truncate text-caption text-muted">Kênh {query.data.channel.name}</p>
                ) : null}
              </div>
              {query.data.templates.length > 0 ? (
                <Button variant="secondary" size="sm" disabled={progress !== null} onClick={() => void run()}>
                  <RefreshCw aria-hidden />
                  Cập nhật số
                </Button>
              ) : null}
            </div>
            {query.data.templates.length === 0 ? (
              <EmptyState icon={LayoutTemplate} text="Chưa có mẫu nào. Dán link mẫu đầu tiên ở ô phía trên." />
            ) : (
              <TemplateList items={query.data.templates} onRemove={setRemoving} timeline />
            )}
          </Card>
        </>
      )}

      <ConfirmSheet
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title="Xóa mẫu khỏi danh sách?"
        description={`${removing?.title || "Mẫu này"} sẽ không còn được tính. Mẫu trên CapCut vẫn giữ nguyên, bạn có thể gửi lại link.`}
        confirmLabel="Xóa khỏi danh sách"
        danger
        onConfirm={async () => {
          if (!removing) return { ok: false };
          const result = await removeMyTemplateAction({ id: removing.id });
          if (!result.ok) return { ok: false, message: result.error.message };
          await queryClient.invalidateQueries({ queryKey: ["templates"] });
          return { ok: true };
        }}
      />
    </>
  );
}
