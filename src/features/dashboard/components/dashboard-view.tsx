"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  TrendingUp,
  TriangleAlert,
  UserPlus,
  Users,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { cn } from "@/lib/utils";
import { getDashboardAction } from "../actions";

const TONES = {
  brand: "bg-brand-tint text-brand-ink",
  cyan: "bg-accent-cyan/20 text-ink",
  violet: "bg-violet-tint text-ink",
  pink: "bg-pink-tint text-ink",
  success: "bg-success-tint text-success-ink",
  warning: "bg-warning-tint text-warning-ink",
} as const;

function Stat({
  icon: Icon,
  label,
  value,
  tone = "brand",
  href,
}: {
  icon: typeof Users;
  label: string;
  value: number | string;
  tone?: keyof typeof TONES;
  href?: string;
}) {
  const card = (
    <Card className="flex h-full flex-col gap-3 transition-transform duration-200 group-hover:-translate-y-0.5">
      <span className={cn("flex size-9 items-center justify-center rounded-xs", TONES[tone])}>
        <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      </span>
      <div>
        <p className="text-h2 font-bold text-ink tabular-nums">{value}</p>
        <p className="text-caption text-body">{label}</p>
      </div>
    </Card>
  );

  return href ? (
    <Link
      href={href as Route}
      className="group block rounded-lg focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
    >
      {card}
    </Link>
  ) : (
    card
  );
}

export function DashboardView() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => unwrap(await getDashboardAction({})),
    refetchInterval: 60_000,
  });

  if (query.isPending) return <Skeleton className="h-64 w-full rounded-lg" />;
  if (query.isError) return <QueryError message={query.error.message} onRetry={() => query.refetch()} />;
  const d = query.data;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 font-bold">Tổng quan</h1>
          <p className="mt-1 text-sm text-body">Tình hình team hôm nay.</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-glass-line bg-card-soft px-2.5 py-1 text-caption font-semibold text-success-ink backdrop-blur-xl">
          <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden />
          Trực tiếp
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat icon={Users} label="Thành viên đang làm" value={d.members} tone="brand" href="/quan-tri/thanh-vien" />
        <Stat icon={Activity} label="Đang online" value={d.onlineNow} tone="cyan" href="/quan-tri/thanh-vien" />
        <Stat icon={TrendingUp} label="Trend chờ duyệt" value={d.pendingTrends} tone="violet" href="/quan-tri/trend" />
        <Stat
          icon={ClipboardList}
          label="Video chờ duyệt"
          value={d.pendingTasks}
          tone="warning"
          href="/quan-tri/giao-viec"
        />
        <Stat
          icon={Download}
          label="Lượt tải thành công hôm nay"
          value={d.downloadsToday}
          tone="pink"
          href="/quan-tri/tai-xuong"
        />
        <Stat
          icon={CheckCircle2}
          label="Bài hoàn thành hôm nay"
          value={d.completionsToday}
          tone="success"
          href="/quan-tri/tien-do"
        />
        <Stat
          icon={TriangleAlert}
          label="Lượt tải lỗi hôm nay"
          value={d.failedDownloadsToday}
          tone="warning"
          href="/quan-tri/tai-xuong"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href={"/quan-tri/bai-hoc" as Route}
          className="group flex items-center gap-3 rounded-lg border border-glass-line bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand-ink">
            <BookOpen className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-h2 font-bold text-ink tabular-nums">{d.publishedSkills}</p>
            <p className="text-caption text-body">Bài học đã đăng</p>
          </div>
          <ChevronRight className="size-5 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
        <Link
          href={"/quan-tri/thanh-vien" as Route}
          className="group flex items-center gap-3 rounded-lg border border-glass-line bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-violet-tint text-ink">
            <UserPlus className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-h2 font-bold text-ink tabular-nums">{d.newMembers}</p>
            <p className="text-caption text-body">Thành viên mới 30 ngày</p>
          </div>
          <ChevronRight className="size-5 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Hoạt động gần đây</h2>
        {d.activity.length === 0 ? (
          <p className="text-sm text-muted">Chưa có hoạt động nào.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {d.activity.map((a, i) => (
              <li key={i} className="flex items-start gap-3 rounded-md px-1 py-2">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand ring-4 ring-brand-tint" aria-hidden />
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm text-ink">{a.label}</span>
                  <span className="text-caption text-muted">
                    {a.actorName ?? "Hệ thống"} · {formatRelative(a.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
