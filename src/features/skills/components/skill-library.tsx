"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, ChevronRight, Lock, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { unwrap } from "@/lib/result";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { cn } from "@/lib/utils";
import { getMyLevels, listMyLearningAction, listSkillsAction } from "../actions";
import { DIFFICULTIES, DIFFICULTY_LABEL } from "../schemas";

type Difficulty = "all" | (typeof DIFFICULTIES)[number];
type View = "all" | "saved" | "completed" | "todo";

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "saved", label: "Đã lưu" },
  { value: "completed", label: "Đã học" },
  { value: "todo", label: "Chưa học" },
];

type Row = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  difficulty: (typeof DIFFICULTIES)[number];
  durationMin: number;
  coverFileId: string | null;
  levelId: string | null;
};

export function SkillLibrary() {
  const [q, setQ] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("all");
  const [view, setView] = useState<View>("all");
  const debouncedQ = useDebouncedValue(q.trim(), 300);

  const skills = useQuery({
    queryKey: ["skills", debouncedQ, difficulty],
    queryFn: async () => unwrap(await listSkillsAction({ q: debouncedQ || undefined, difficulty })),
    placeholderData: keepPreviousData,
  });
  const learning = useQuery({
    queryKey: ["my-learning"],
    queryFn: async () => unwrap(await listMyLearningAction({})),
  });
  const levels = useQuery({
    queryKey: ["levels-progress"],
    queryFn: async () => unwrap(await getMyLevels({})),
  });

  const progress = useMemo(() => {
    const map = new Map<string, "saved" | "completed">();
    for (const row of learning.data ?? []) map.set(row.skillId, row.status);
    return map;
  }, [learning.data]);

  const rows = useMemo(() => (skills.data ?? []) as Row[], [skills.data]);

  const viewCounts = useMemo(() => {
    const counts: Record<View, number> = { all: rows.length, saved: 0, completed: 0, todo: 0 };
    for (const row of rows) {
      const state = progress.get(row.id);
      if (state === "saved") counts.saved += 1;
      if (state === "completed") counts.completed += 1;
      else counts.todo += 1;
    }
    return counts;
  }, [rows, progress]);

  /** Groups the visible skills under their level, in level order. Unassigned skills go last. */
  const groups = useMemo(() => {
    const visible = rows.filter((row) => {
      const state = progress.get(row.id);
      if (view === "saved") return state === "saved";
      if (view === "completed") return state === "completed";
      if (view === "todo") return state !== "completed";
      return true;
    });
    const order = levels.data?.levels ?? [];
    const result = order
      .map((level) => ({ level, items: visible.filter((r) => r.levelId === level.id) }))
      .filter((g) => g.items.length > 0);
    const loose = visible.filter((r) => !r.levelId || !order.some((l) => l.id === r.levelId));
    if (loose.length > 0) result.push({ level: null as never, items: loose });
    return result;
  }, [rows, levels.data, view, progress]);

  const emptyText =
    view === "saved"
      ? "Bạn chưa lưu bài nào. Bấm Lưu bài trong một bài học để xem lại tại đây."
      : view === "completed"
        ? "Bạn chưa học xong bài nào. Đánh dấu Đã học khi hoàn thành một bài nhé."
        : view === "todo"
          ? "Bạn đã hoàn thành tất cả bài phù hợp. Giỏi lắm!"
          : "Chưa có bài nào phù hợp. Thử từ khóa hoặc độ khó khác.";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h1 font-bold">Học</h1>
        <p className="mt-1 text-sm text-body">Lộ trình từ Level 1, hoàn thành bài bắt buộc để mở level tiếp theo.</p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm bài học"
          aria-label="Tìm bài học"
          className="rounded-full pl-11"
        />
      </div>

      <div
        role="group"
        aria-label="Lọc theo độ khó"
        className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {(["all", ...DIFFICULTIES] as const).map((d) => (
          <Chip key={d} active={difficulty === d} onClick={() => setDifficulty(d)}>
            {d === "all" ? "Mọi độ khó" : DIFFICULTY_LABEL[d]}
          </Chip>
        ))}
      </div>

      <div
        role="group"
        aria-label="Lọc theo tiến độ"
        className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {VIEWS.map((v) => (
          <Chip key={v.value} active={view === v.value} onClick={() => setView(v.value)}>
            {v.label}
            <span className={view === v.value ? "ml-1.5 text-bg/70" : "ml-1.5 text-muted"}>{viewCounts[v.value]}</span>
          </Chip>
        ))}
      </div>

      {skills.isPending || levels.isPending || learning.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      ) : skills.isError || levels.isError || learning.isError ? (
        <QueryError
          message={
            skills.error?.message ??
            levels.error?.message ??
            learning.error?.message ??
            "Không tải được dữ liệu bài học."
          }
          onRetry={() => {
            void skills.refetch();
            void levels.refetch();
            void learning.refetch();
          }}
        />
      ) : groups.length === 0 ? (
        <Card>
          <EmptyState icon={BookOpen} text={emptyText} />
        </Card>
      ) : (
        groups.map((group) => {
          const status = group.level ? levels.data?.levels.find((l) => l.id === group.level.id) : null;
          const locked = status ? !status.unlocked : false;
          return (
            <section key={group.level?.id ?? "loose"} className="flex flex-col gap-3">
              {group.level ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xs bg-linear-to-br from-accent-cyan to-brand text-sm font-bold text-night shadow-soft">
                        {group.level.number}
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-h3 font-semibold text-ink">
                          Level {group.level.number}: {group.level.name}
                        </h2>
                        {group.level.description ? (
                          <p className="truncate text-caption text-muted">{group.level.description}</p>
                        ) : null}
                      </div>
                    </div>
                    {locked ? (
                      <Badge>
                        <Lock aria-hidden /> Chưa mở
                      </Badge>
                    ) : status?.complete ? (
                      <Badge variant="success">
                        <CheckCircle2 aria-hidden /> Hoàn thành
                      </Badge>
                    ) : null}
                  </div>
                  {status && status.requiredTotal > 0 ? (
                    <div className="flex items-center gap-3 rounded-full border border-glass-line bg-card-soft px-3 py-2 shadow-soft backdrop-blur-xl">
                      <Progress
                        value={(status.requiredDone / status.requiredTotal) * 100}
                        className="flex-1"
                        label={`Level ${group.level.number}`}
                      />
                      <span className="shrink-0 text-caption font-semibold text-muted tabular-nums">
                        {status.requiredDone}/{status.requiredTotal}
                      </span>
                    </div>
                  ) : null}
                  {locked ? (
                    <p className="rounded-sm bg-surface/70 px-3 py-2 text-sm text-body">
                      Hoàn thành các bài bắt buộc ở level trước để mở level này.
                    </p>
                  ) : null}
                </div>
              ) : (
                <h2 className="text-h3 font-semibold text-ink">Bài khác</h2>
              )}
              <ul className="flex flex-col gap-2.5">
                {group.items.map((s) => {
                  const state = progress.get(s.id);
                  const card = (
                    <>
                      <div className="flex aspect-video w-28 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface">
                        {s.coverFileId && !locked ? (
                          // eslint-disable-next-line @next/next/no-img-element -- our own file route
                          <img
                            src={`/api/files/${s.coverFileId}`}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="size-full object-cover"
                          />
                        ) : (
                          <BookOpen className="size-6 text-muted" aria-hidden />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-semibold text-ink">{s.title}</p>
                        {s.summary ? <p className="mt-1 line-clamp-2 text-caption text-body">{s.summary}</p> : null}
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Badge>{DIFFICULTY_LABEL[s.difficulty]}</Badge>
                          {s.durationMin ? <Badge>{s.durationMin} phút</Badge> : null}
                          {state === "completed" ? (
                            <Badge variant="success">
                              <CheckCircle2 aria-hidden /> Đã học
                            </Badge>
                          ) : state === "saved" ? (
                            <Badge variant="brand">Đã lưu</Badge>
                          ) : null}
                        </div>
                      </div>
                      {locked ? (
                        <Lock className="size-5 shrink-0 self-center text-muted" aria-hidden />
                      ) : (
                        <ChevronRight className="size-5 shrink-0 self-center text-muted" aria-hidden />
                      )}
                    </>
                  );
                  return (
                    <li key={s.id}>
                      {locked ? (
                        <div
                          className="flex gap-3 rounded-lg border border-glass-line bg-surface/50 p-3 opacity-70"
                          aria-disabled="true"
                        >
                          {card}
                        </div>
                      ) : (
                        <Link
                          href={`/hoc/${s.slug}` as Route}
                          className={cn(
                            "group flex gap-3 rounded-lg border border-glass-line bg-card p-3 shadow-card transition-all duration-200",
                            "hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]",
                          )}
                        >
                          {card}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
