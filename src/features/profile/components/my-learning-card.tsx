import { Bookmark, CheckCircle2, ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { DIFFICULTY_LABEL } from "@/lib/difficulty";
import { formatRelative } from "@/lib/format";
import type { LevelStatus } from "@/lib/levels";
import type { CompletedLesson, SavedLesson } from "../service";

export function MyLearningCard({
  levels,
  currentLevelId,
  completedCount,
  savedCount,
}: {
  levels: LevelStatus[];
  currentLevelId: string | null;
  completedCount: number;
  savedCount: number;
}) {
  const current = levels.find((level) => level.id === currentLevelId) ?? null;
  const completedLevels = levels.filter((level) => level.complete).length;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-h3 font-semibold text-ink">Tiến độ học</h2>
          <p className="mt-0.5 text-caption text-muted">
            {current ? `Level ${current.number}: ${current.name}` : "Chưa có lộ trình"}
          </p>
        </div>
        <Link
          href="/hoc"
          className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand-ink focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none"
        >
          Mở thư viện
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>

      {current && current.requiredTotal > 0 ? (
        <div className="mt-3 flex items-center gap-3 rounded-full border border-glass-line bg-surface/70 px-3 py-2">
          <Progress
            value={(current.requiredDone / current.requiredTotal) * 100}
            className="flex-1"
            label={`Level ${current.number}`}
          />
          <span className="shrink-0 text-caption font-semibold text-muted tabular-nums">
            {current.requiredDone}/{current.requiredTotal}
          </span>
        </div>
      ) : current ? (
        <p className="mt-3 rounded-sm bg-surface/70 px-3 py-2 text-sm text-body">Level này không có bài bắt buộc.</p>
      ) : null}

      <dl className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-md bg-surface/70 px-3 py-2">
          <dt className="text-caption text-muted">Bài đã học</dt>
          <dd className="text-lg font-bold text-ink tabular-nums">{completedCount}</dd>
        </div>
        <div className="rounded-md bg-surface/70 px-3 py-2">
          <dt className="text-caption text-muted">Bài đã lưu</dt>
          <dd className="text-lg font-bold text-ink tabular-nums">{savedCount}</dd>
        </div>
        <div className="rounded-md bg-surface/70 px-3 py-2">
          <dt className="text-caption text-muted">Level xong</dt>
          <dd className="text-lg font-bold text-ink tabular-nums">
            {completedLevels}/{levels.length}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

export function CompletedLessonsCard({ lessons }: { lessons: CompletedLesson[] }) {
  if (lessons.length === 0) return null;

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3 font-semibold text-ink">Đã học gần đây</h2>
        <Badge variant="success">
          <CheckCircle2 aria-hidden />
        </Badge>
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {lessons.map((lesson) => (
          <li key={lesson.skillId}>
            <Link
              href={`/hoc/${lesson.slug}` as Route}
              className="flex items-center gap-3 rounded-md bg-surface/70 px-3 py-2.5 transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:bg-surface"
            >
              <CheckCircle2 className="size-4 shrink-0 text-success-ink" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{lesson.title}</p>
                <p className="text-caption text-muted">
                  {lesson.completedAt ? `Hoàn thành ${formatRelative(lesson.completedAt)}` : "Đã hoàn thành"}
                </p>
              </div>
              <Badge>{DIFFICULTY_LABEL[lesson.difficulty]}</Badge>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function SavedLessonsCard({ lessons }: { lessons: SavedLesson[] }) {
  const visible = lessons.slice(0, 5);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3 font-semibold text-ink">Bài đã lưu</h2>
        <Badge>{lessons.length}</Badge>
      </div>

      {visible.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Chưa lưu bài nào. Lưu bài trong thư viện để xem lại nhanh tại đây.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {visible.map((lesson) => (
            <li key={lesson.skillId}>
              <Link
                href={`/hoc/${lesson.slug}` as Route}
                className="flex items-center gap-3 rounded-md bg-surface/70 px-3 py-2.5 transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:bg-surface"
              >
                <Bookmark className="size-4 shrink-0 text-brand-ink" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{lesson.title}</span>
                <Badge>{DIFFICULTY_LABEL[lesson.difficulty]}</Badge>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {lessons.length > visible.length ? (
        <p className="mt-2 text-caption text-muted">Còn {lessons.length - visible.length} bài đã lưu khác.</p>
      ) : null}
    </Card>
  );
}
