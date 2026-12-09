import { BookOpen, ChevronRight, ClipboardList, Download, Music2, TrendingUp, type LucideIcon } from "lucide-react";
import type { Route } from "next";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { HomeProgress } from "@/features/skills/components/home-progress";
import { DIFFICULTY_LABEL } from "@/features/skills/schemas";
import { listNewestPublishedSkills } from "@/features/skills/service";
import { getMyTaskCounts } from "@/features/tasks/service";
import { listFeed } from "@/features/trends/service";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { computeLevelStatus } from "@/lib/levels";
import { requireUser } from "@/lib/session";

type Shortcut = {
  href: Route;
  label: string;
  icon: LucideIcon;
  tone: "cyan" | "violet" | "pink" | "ink";
};

const SHORTCUTS: Shortcut[] = [
  { href: "/hoc", label: "Học", icon: BookOpen, tone: "cyan" },
  { href: "/trend?type=capcut_edit" as Route, label: "CapCut", icon: TrendingUp, tone: "violet" },
  { href: "/trend?type=sound" as Route, label: "Nhạc", icon: Music2, tone: "pink" },
  { href: "/tai", label: "Tải TikTok", icon: Download, tone: "ink" },
];

function greeting(date = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(date));
  if (hour < 11) return "Chào buổi sáng";
  if (hour < 14) return "Chào buổi trưa";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

export default async function HomePage() {
  const user = await requireUser();
  const [capcut, sound, newestSkills, levelStatus, taskCounts] = await Promise.all([
    listFeed({ type: "capcut_edit", range: "today" }, user.id, 12),
    listFeed({ type: "sound", range: "today" }, user.id, 12),
    listNewestPublishedSkills(6),
    computeLevelStatus(user.id),
    getMyTaskCounts(user.id),
  ]);
  const hot = [...capcut, ...sound].sort((a, b) => b.heatScore - a.heatScore).slice(0, 3);
  const unlocked = new Map(levelStatus.levels.map((level) => [level.id, level.unlocked]));
  const newSkills = newestSkills.filter((skill) => !skill.levelId || unlocked.get(skill.levelId) !== false).slice(0, 3);
  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-xl border border-glass-line bg-linear-to-br from-brand-tint via-card to-violet-tint p-5 shadow-card">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-10 size-44 rounded-full bg-accent-cyan/30 blur-2xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 -left-12 size-40 rounded-full bg-accent-pink/25 blur-2xl"
        />
        <div className="relative">
          <p className="text-sm font-medium text-body">{greeting()},</p>
          <h1 className="mt-0.5 text-h1 font-bold">{user.name}</h1>
          <div className="mt-4">
            <HomeProgress initialData={levelStatus} />
          </div>
        </div>
      </section>

      <nav aria-label="Lối tắt" className="grid grid-cols-4 gap-2.5">
        {SHORTCUTS.map(({ href, label, icon, tone }) => (
          <Link
            key={label}
            href={href}
            className="group flex flex-col items-center gap-2 rounded-md text-center focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-95"
          >
            <IconTile
              icon={icon}
              tone={tone}
              size="lg"
              className="transition-transform duration-200 group-active:scale-95"
            />
            <span className="text-caption font-semibold text-ink">{label}</span>
          </Link>
        ))}
      </nav>

      <Link
        href="/viec"
        className="group flex items-center gap-3 rounded-lg border border-glass-line bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-warning-tint text-warning-ink">
          <ClipboardList className="size-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">
            {taskCounts.todo > 0 ? `${taskCounts.todo} việc cần làm` : "Việc của tôi"}
          </p>
          <p className="text-caption text-body">
            {taskCounts.rejected > 0
              ? `${taskCounts.rejected} việc cần sửa · ${taskCounts.submitted} chờ duyệt`
              : taskCounts.submitted > 0
                ? `${taskCounts.submitted} video đang chờ duyệt`
                : "Xem việc được giao và video đã gửi"}
          </p>
        </div>
        <ChevronRight
          className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </Link>

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-h3 font-semibold">Trend nóng hôm nay</h2>
            <p className="text-caption text-muted">Tổng hợp từ Radar Xu hướng</p>
          </div>
          <Link
            href="/trend"
            className="flex items-center gap-0.5 rounded-full text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
          >
            Xem tất cả
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
        {hot.length === 0 ? (
          <Card>
            <EmptyState icon={TrendingUp} text="Hôm nay chưa có trend nào được duyệt." />
          </Card>
        ) : (
          <div className="-mx-4 no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
            {hot.map((t) => (
              <Link
                key={t.id}
                href={`/trend?type=${t.type}` as Route}
                className="group relative w-36 shrink-0 overflow-hidden rounded-md border border-glass-line bg-surface shadow-card transition-transform duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.97]"
              >
                <div className="aspect-[9/16]">
                  {t.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote TikTok thumbnail
                    <img
                      src={t.coverUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted">
                      {t.type === "sound" ? <Music2 aria-hidden /> : <TrendingUp aria-hidden />}
                    </div>
                  )}
                </div>
                <div className="absolute inset-0 bg-linear-to-t from-night/90 via-night/10 to-transparent" />
                <div className="absolute top-2 left-2">
                  <Badge variant={t.type === "sound" ? "pink" : "violet"}>
                    {t.type === "sound" ? "Nhạc" : "CapCut"}
                  </Badge>
                </div>
                <p className="absolute inset-x-2 bottom-2 line-clamp-2 text-sm font-semibold text-white">
                  {t.title || "Trend mới"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-h3 font-semibold">Bài học mới</h2>
            <p className="text-caption text-muted">Cập nhật từ thư viện kỹ năng</p>
          </div>
          <Link
            href="/hoc"
            className="flex items-center gap-0.5 rounded-full text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
          >
            Xem tất cả
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
        {newSkills.length === 0 ? (
          <Card>
            <EmptyState icon={BookOpen} text="Chưa có bài học nào được đăng." />
          </Card>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {newSkills.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/hoc/${s.slug}` as Route}
                  className="group flex gap-3 rounded-lg border border-glass-line bg-card p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
                >
                  <div className="flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface">
                    {s.coverFileId ? (
                      // eslint-disable-next-line @next/next/no-img-element -- our own file route
                      <img
                        src={`/api/files/${s.coverFileId}`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                    ) : (
                      <BookOpen className="size-5 text-muted" aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-ink">{s.title}</p>
                    {s.summary ? <p className="mt-0.5 line-clamp-1 text-caption text-body">{s.summary}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge>{DIFFICULTY_LABEL[s.difficulty]}</Badge>
                      {s.durationMin ? <Badge>{s.durationMin} phút</Badge> : null}
                    </div>
                  </div>
                  <ChevronRight className="size-5 shrink-0 self-center text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href="/tai"
        className="relative overflow-hidden rounded-lg bg-linear-to-br from-night to-night-soft p-4 text-white shadow-card transition-transform duration-200 active:scale-[0.99]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-8 -right-6 size-28 rounded-full bg-brand/40 blur-2xl"
        />
        <div className="relative flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-white/15 ring-1 ring-white/20">
            <Download className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Tải TikTok không logo</p>
            <p className="text-caption text-white/70">Video, ảnh và nhạc trong vài giây</p>
          </div>
          <ChevronRight className="size-5 text-white/70" aria-hidden />
        </div>
      </Link>
    </div>
  );
}
