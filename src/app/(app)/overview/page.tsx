import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  Clapperboard,
  Download,
  Heart,
  Images,
  LayoutTemplate,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { CoverImage } from "@/components/ui/cover-image";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { listFeed } from "@/features/trends/service";
import { requireUser } from "@/lib/session";

type Shortcut = {
  href: Route;
  label: string;
  hint: string;
  icon: LucideIcon;
};

const SHORTCUTS: Shortcut[] = [
  { href: "/guides", label: "Hướng dẫn Edit", hint: "Video thực hành", icon: Clapperboard },
  { href: "/materials", label: "Kho tư liệu", hint: "Ảnh sưu tầm", icon: Images },
  { href: "/articles", label: "Tư liệu quý", hint: "Mẹo hay và cách xử lý lỗi", icon: BookMarked },
  {
    href: "/trends?type=capcut_edit" as Route,
    label: "Trend CapCut",
    hint: "Mẫu đang hot",
    icon: TrendingUp,
  },
  { href: "/download", label: "Tải video", hint: "Video, ảnh, nhạc", icon: Download },
  { href: "/ai", label: "Trợ lý AI", hint: "Viết prompt & tạo ảnh", icon: Sparkles },
  { href: "/templates", label: "Mẫu CapCut", hint: "Lượt xuất và xếp hạng", icon: LayoutTemplate },
  { href: "/materials/yeu-thich", label: "Ảnh yêu thích", hint: "Ảnh bạn đã thả tim", icon: Heart },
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
  const [capcut, sound] = await Promise.all([
    listFeed({ type: "capcut_edit", range: "all" }, user.id, 6, "hot"),
    listFeed({ type: "sound", range: "all" }, user.id, 6, "hot"),
  ]);
  const hot = [...capcut, ...sound].sort((a, b) => b.heatScore - a.heatScore).slice(0, 6);

  const today = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-xl border border-line bg-card p-4 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-linear-to-l from-brand-tint/80 via-brand-tint/30 to-transparent"
        />
        <div className="relative flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-caption font-medium text-muted">
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              {today}
            </p>
            <p className="mt-2 text-sm text-body">{greeting()},</p>
            <h1 className="truncate text-h1 font-bold">{user.name}</h1>
          </div>
          <Link
            href="/guides"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-night transition-transform hover:bg-brand-strong focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-[0.97]"
          >
            Học edit
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <nav aria-label="Lối tắt" className="grid grid-cols-4 gap-x-1 gap-y-4 sm:gap-3">
        {SHORTCUTS.map(({ href, label, hint, icon }) => (
          <Link
            key={label}
            href={href}
            className="group flex flex-col items-center gap-1.5 rounded-lg text-center focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none active:scale-[0.96] sm:min-h-[76px] sm:flex-row sm:gap-3 sm:border sm:border-line sm:bg-card sm:p-3.5 sm:text-left sm:transition-colors sm:hover:border-brand/30 sm:active:scale-100"
          >
            <IconTile icon={icon} tone="soft" size="lg" className="sm:size-11 sm:rounded-md sm:[&_svg]:size-5" />
            <span className="w-full min-w-0 sm:flex-1">
              <span className="block text-caption font-medium text-balance text-ink sm:text-sm sm:font-semibold">
                {label}
              </span>
              <span className="hidden text-caption text-muted xl:block">{hint}</span>
            </span>
          </Link>
        ))}
      </nav>

      <section aria-labelledby="hot-trends" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="hot-trends" className="text-h3 font-semibold">
            Trend nóng
          </h2>
          <Link
            href="/trends"
            className="-mr-2 flex h-11 items-center rounded-full px-2 text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
          >
            Xem tất cả
          </Link>
        </div>
        {hot.length === 0 ? (
          <Card>
            <EmptyState icon={TrendingUp} text="Chưa có trend nào được duyệt." />
          </Card>
        ) : (
          <ul className="-mx-4 no-scrollbar flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-6 md:px-0">
            {hot.map((trend) => (
              <li key={trend.id} className="w-32 shrink-0 snap-start md:w-auto">
                <Link
                  href={`/trends?type=${trend.type}` as Route}
                  prefetch={false}
                  className="relative block aspect-[9/16] overflow-hidden rounded-lg border border-line bg-surface focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:opacity-80"
                >
                  {trend.coverUrl ? (
                    <CoverImage src={trend.coverUrl} />
                  ) : (
                    <span className="flex size-full items-center justify-center">
                      <TrendingUp className="size-5 text-muted" aria-hidden />
                    </span>
                  )}
                  <span className="absolute inset-0 bg-linear-to-t from-night/90 via-night/10 to-transparent" />
                  <span className="absolute inset-x-2.5 bottom-2.5 line-clamp-2 text-caption font-semibold text-white">
                    {trend.title || "Trend mới"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
