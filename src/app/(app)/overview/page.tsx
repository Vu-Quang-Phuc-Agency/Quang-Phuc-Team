import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChevronRight,
  Clapperboard,
  ClipboardList,
  Download,
  Images,
  LayoutTemplate,
  Music2,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { TaskStatusBadge } from "@/features/tasks/components/task-status-badge";
import { listMyTasks } from "@/features/tasks/service";
import type { TaskItem } from "@/features/tasks/types";
import { listFeed } from "@/features/trends/service";
import { formatDate, formatRelative } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

type Shortcut = {
  href: Route;
  label: string;
  hint: string;
  icon: LucideIcon;
};

const SHORTCUTS: Shortcut[] = [
  { href: "/guides", label: "Hướng dẫn Edit", hint: "Video thực hành", icon: Clapperboard },
  { href: "/materials", label: "Tư liệu", hint: "Ảnh sưu tầm", icon: Images },
  { href: "/articles", label: "Mẹo hay & xử lý lỗi", hint: "Mẹo và cách xử lý lỗi thường gặp", icon: BookMarked },
  {
    href: "/trends?type=capcut_edit" as Route,
    label: "Trend CapCut",
    hint: "Mẫu đang hot",
    icon: TrendingUp,
  },
  { href: "/trends?type=sound" as Route, label: "Nhạc", hint: "Âm thanh thịnh hành", icon: Music2 },
  { href: "/download", label: "Tải TikTok", hint: "Video, ảnh, nhạc", icon: Download },
  { href: "/tasks", label: "Việc của tôi", hint: "Việc được giao", icon: ClipboardList },
  { href: "/templates", label: "Mẫu CapCut", hint: "Lượt xuất và xếp hạng", icon: LayoutTemplate },
];

function greeting(date = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(date));
  if (hour < 11) return "Chào buổi sáng";
  if (hour < 14) return "Chào buổi trưa";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

function isOverdue(task: TaskItem) {
  return (
    task.dueAt !== null &&
    new Date(task.dueAt).getTime() < Date.now() &&
    (task.status === "assigned" || task.status === "in_progress" || task.status === "rejected")
  );
}

export default async function HomePage() {
  const user = await requireUser();
  const [capcut, sound, myTasks] = await Promise.all([
    listFeed({ type: "capcut_edit", range: "today" }, user.id, 3),
    listFeed({ type: "sound", range: "today" }, user.id, 3),
    listMyTasks(user.id, "todo", 3),
  ]);

  const hot = [...capcut, ...sound].sort((a, b) => b.heatScore - a.heatScore).slice(0, 3);
  const tasks = myTasks.items.slice(0, 3);
  const counts = myTasks.counts;

  const summary =
    counts.todo > 0
      ? `Bạn có ${counts.todo} việc đang cần làm${counts.submitted > 0 ? ` và ${counts.submitted} video chờ duyệt` : ""}.`
      : counts.submitted > 0
        ? `${counts.submitted} video đang chờ quản trị duyệt.`
        : "Mọi việc đã ổn. Xem thêm hướng dẫn edit để nâng tay nghề nhé.";

  const today = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  return (
    <div className="flex flex-col gap-5">
      <section className="relative overflow-hidden rounded-xl border border-line bg-card p-5 shadow-card sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-linear-to-l from-brand-tint/80 via-brand-tint/30 to-transparent"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-caption font-medium text-muted">
              <CalendarDays className="size-4" aria-hidden />
              {today}
            </p>
            <p className="mt-3 text-sm text-body">{greeting()},</p>
            <h1 className="mt-0.5 text-h1 font-bold">{user.name}</h1>
            <p className="mt-1.5 max-w-xl text-sm text-body">{summary}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/guides"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-night shadow-soft transition-colors hover:bg-brand-strong focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
              >
                Xem hướng dẫn Edit
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/tasks"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink transition-colors hover:border-brand/30 hover:bg-surface focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                <ClipboardList className="size-4 text-muted" aria-hidden />
                Việc của tôi
              </Link>
            </div>
          </div>
        </div>
      </section>

      <nav aria-label="Lối tắt" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SHORTCUTS.map(({ href, label, hint, icon }) => (
          <Link
            key={label}
            href={href}
            className="group flex min-h-[76px] items-center gap-3 rounded-lg border border-line bg-card p-3.5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:translate-y-0"
          >
            <IconTile icon={icon} tone="brand" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{label}</span>
              <span className="block truncate text-caption text-muted">{hint}</span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        ))}
      </nav>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-h3 font-semibold">Việc đang làm</h2>
                {counts.todo > 0 ? <Badge variant="brand">{counts.todo}</Badge> : null}
              </div>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-0.5 rounded-full text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                Xem tất cả
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
            {tasks.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                text={
                  counts.submitted > 0
                    ? `${counts.submitted} video đang chờ duyệt. Việc mới sẽ xuất hiện ở đây.`
                    : "Chưa có việc nào cần làm. Việc mới sẽ xuất hiện ở đây kèm thông báo."
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {tasks.map((task) => {
                  const overdue = isOverdue(task);
                  return (
                    <li key={task.id}>
                      <Link
                        href="/tasks"
                        className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
                      >
                        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-sm bg-warning-tint text-warning-ink">
                          <ClipboardList className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{task.title}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption">
                            {task.dueAt ? (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 text-muted",
                                  overdue && "font-semibold text-danger-ink",
                                )}
                              >
                                <CalendarDays className="size-3.5" aria-hidden />
                                Hạn {formatDate(task.dueAt)}
                                {overdue ? " · Quá hạn" : ""}
                              </span>
                            ) : (
                              <span className="text-muted">Giao {formatRelative(task.createdAt)}</span>
                            )}
                            <TaskStatusBadge status={task.status} />
                          </span>
                        </span>
                        <ChevronRight className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-muted" aria-hidden />
                <h2 className="text-sm font-semibold">Trend nóng hôm nay</h2>
              </div>
              <Link
                href="/trends"
                className="rounded-full text-caption font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
              >
                Xem tất cả
              </Link>
            </div>
            {hot.length === 0 ? (
              <EmptyState icon={TrendingUp} text="Hôm nay chưa có trend nào được duyệt." />
            ) : (
              <ul className="divide-y divide-line">
                {hot.map((trend) => (
                  <li key={trend.id}>
                    <Link
                      href={`/trends?type=${trend.type}` as Route}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
                    >
                      <span className="relative flex aspect-[9/12] w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-surface">
                        {trend.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- remote TikTok thumbnail
                          <img
                            src={trend.coverUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="size-full object-cover"
                          />
                        ) : trend.type === "sound" ? (
                          <Music2 className="size-4 text-muted" aria-hidden />
                        ) : (
                          <TrendingUp className="size-4 text-muted" aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-semibold text-ink">
                          {trend.title || "Trend mới"}
                        </span>
                        <span className="mt-1 block">
                          <Badge variant={trend.type === "sound" ? "solid" : "brand"}>
                            {trend.type === "sound" ? "Nhạc" : "CapCut"}
                          </Badge>
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Link
        href="/download"
        className="group relative overflow-hidden rounded-xl bg-brand p-4 text-night shadow-card transition-colors hover:bg-brand-strong focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
      >
        <div aria-hidden className="absolute -top-10 -right-6 size-28 rounded-full bg-white/20" />
        <div aria-hidden className="absolute right-16 -bottom-14 size-24 rounded-full bg-white/20" />
        <div className="relative flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-night/10 ring-1 ring-night/15">
            <Download className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Tải TikTok không logo</p>
            <p className="text-caption text-night/70">Video, ảnh và nhạc trong vài giây</p>
          </div>
          <ArrowRight
            className="size-5 shrink-0 text-night/80 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </div>
      </Link>
    </div>
  );
}
