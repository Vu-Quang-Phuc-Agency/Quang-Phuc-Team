"use client";
import { useQuery } from "@tanstack/react-query";
import {
  BookMarked,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  ClipboardList,
  Download,
  Flag,
  Images,
  MessagesSquare,
  TrendingUp,
  TriangleAlert,
  UserCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { cn } from "@/lib/utils";
import { getDashboardAction } from "../actions";

function PriorityCard({
  icon: Icon,
  label,
  detail,
  value,
  href,
  tone = "brand",
}: {
  icon: LucideIcon;
  label: string;
  detail: string;
  value: number;
  href: Route;
  tone?: "brand" | "warning" | "danger";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-3 rounded-lg border bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:translate-y-0",
        value > 0 ? "border-line hover:border-brand/30" : "border-line",
      )}
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-md",
          tone === "danger"
            ? "bg-danger-tint text-danger-ink"
            : tone === "warning"
              ? "bg-warning-tint text-warning-ink"
              : "bg-brand-tint text-brand-ink",
        )}
      >
        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="text-h2 font-bold text-ink tabular-nums">{value}</span>
          <span className="truncate text-sm font-semibold text-ink">{label}</span>
        </span>
        <span className="mt-0.5 block truncate text-caption text-muted">{detail}</span>
      </span>
      <ChevronRight
        className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

function QuickAction({ href, icon: Icon, label }: { href: Route; icon: LucideIcon; label: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-2.5 rounded-lg border border-line bg-card p-3 text-sm font-semibold text-ink shadow-card transition-colors hover:border-brand/30 hover:bg-brand-tint/40 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface text-muted">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ChevronRight
        className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

function TodayMetric({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-md border border-line bg-card-soft px-3 py-2.5">
      <p className="text-h3 font-bold text-ink tabular-nums">{value}</p>
      <p className="mt-0.5 text-caption text-muted">{label}</p>
    </div>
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
  const needAttention =
    d.pendingTasks + d.pendingTrends + d.failedDownloadsToday + d.openReports + d.pendingApplications + d.newFeedback;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Tổng quan"
        description="Ưu tiên việc cần xử lý, sau đó xem nhanh hoạt động của team."
        action={
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-caption font-semibold text-success-ink">
            <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden />
            Trực tiếp
          </span>
        }
      />

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-h3 font-semibold text-ink">Cần xử lý</h2>
            <p className="text-caption text-muted">
              {needAttention > 0 ? `${needAttention} việc đang chờ quản trị` : "Không có việc nào đang chờ."}
            </p>
          </div>
          {needAttention === 0 ? (
            <span className="inline-flex items-center gap-1 text-caption font-semibold text-success-ink">
              <CheckCircle2 className="size-4" aria-hidden /> Đã xử lý hết
            </span>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <PriorityCard
            icon={ClipboardList}
            label="Video chờ duyệt"
            detail="Duyệt hoặc trả lại video thành viên đã gửi"
            value={d.pendingTasks}
            href="/admin/tasks"
            tone={d.pendingTasks > 0 ? "warning" : "brand"}
          />
          <PriorityCard
            icon={TrendingUp}
            label="Trend chờ duyệt"
            detail="Chọn trend hữu ích để đưa vào radar"
            value={d.pendingTrends}
            href="/admin/trends"
          />
          <PriorityCard
            icon={UserCheck}
            label="Hồ sơ chờ xử lý"
            detail="Duyệt hoặc yêu cầu bổ sung hồ sơ /thongtin"
            value={d.pendingApplications}
            href="/admin/applications"
            tone={d.pendingApplications > 0 ? "warning" : "brand"}
          />
          <PriorityCard
            icon={MessagesSquare}
            label="Góp ý mới"
            detail="Tiếp nhận và xử lý góp ý từ /thongtin"
            value={d.newFeedback}
            href="/admin/feedback"
            tone={d.newFeedback > 0 ? "warning" : "brand"}
          />
          <PriorityCard
            icon={Flag}
            label="Báo lỗi chờ xử lý"
            detail="Phản hồi của thành viên về nội dung thư viện"
            value={d.openReports}
            href="/admin/reports"
            tone={d.openReports > 0 ? "warning" : "brand"}
          />
          <PriorityCard
            icon={TriangleAlert}
            label="Lượt tải lỗi hôm nay"
            detail="Kiểm tra link hoặc công cụ tải"
            value={d.failedDownloadsToday}
            href="/admin/downloads"
            tone={d.failedDownloadsToday > 0 ? "danger" : "brand"}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Thao tác nhanh</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <QuickAction href="/admin/tasks" icon={ClipboardList} label="Giao việc" />
          <QuickAction href="/admin/trends" icon={TrendingUp} label="Duyệt trend" />
          <QuickAction href="/admin/lessons/new" icon={BookOpen} label="Thêm bài học" />
          <QuickAction href="/admin/guides/new" icon={Clapperboard} label="Thêm hướng dẫn" />
          <QuickAction href="/admin/materials/new" icon={Images} label="Thêm tư liệu" />
          <QuickAction href="/admin/articles/new" icon={BookMarked} label="Viết bài" />
          <QuickAction href="/admin/members" icon={UserPlus} label="Thành viên" />
          <QuickAction href="/admin/applications" icon={UserCheck} label="Hồ sơ đăng ký" />
          <QuickAction href="/admin/feedback" icon={MessagesSquare} label="Góp ý" />
        </div>
      </section>

      <Card className="flex flex-col gap-3">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Team hôm nay</h2>
          <p className="text-caption text-muted">Số liệu thật, cập nhật mỗi phút.</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <TodayMetric value={d.members} label="Thành viên đang hoạt động" />
          <TodayMetric value={d.onlineNow} label="Đang online" />
          <TodayMetric value={d.downloadsToday} label="Lượt tải thành công" />
          <TodayMetric value={d.completionsToday} label="Bài hoàn thành" />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="size-3.5" aria-hidden /> {d.publishedSkills} bài đã đăng
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3.5" aria-hidden /> {d.newMembers} thành viên mới trong 30 ngày
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="size-3.5" aria-hidden /> {d.approvedApplications} hồ sơ đã duyệt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clapperboard className="size-3.5" aria-hidden /> {d.publishedGuides} video hướng dẫn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Images className="size-3.5" aria-hidden /> {d.publishedMaterials} ảnh tư liệu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookMarked className="size-3.5" aria-hidden /> {d.publishedArticles} bài viết
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Download className="size-3.5" aria-hidden /> {d.failedDownloadsToday} lượt tải lỗi hôm nay
          </span>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <CalendarCheck className="size-4 text-muted" aria-hidden />
          <h2 className="text-h3 font-semibold text-ink">Hoạt động gần đây</h2>
        </div>
        {d.activity.length === 0 ? (
          <p className="text-sm text-muted">Chưa có hoạt động nào.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {d.activity.map((a, i) => (
              <li key={i} className="flex items-start gap-3 border-b border-line py-2 last:border-0">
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
