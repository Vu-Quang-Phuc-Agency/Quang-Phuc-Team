"use client";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Plus, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { listAdminSkillsAction } from "../actions";
import { DIFFICULTY_LABEL } from "../schemas";

type StatusFilter = "all" | "published" | "draft";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "published", label: "Đã đăng" },
  { value: "draft", label: "Nháp" },
];

export function AdminSkillList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const query = useQuery({
    queryKey: ["skills-admin"],
    queryFn: async () => unwrap(await listAdminSkillsAction({})),
  });

  const rows = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => {
    const published = rows.filter((row) => row.status === "published").length;
    return { all: rows.length, published, draft: rows.length - published };
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      return !needle || row.title.toLowerCase().includes(needle);
    });
  }, [rows, q, status]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Bài học"
        description={
          rows.length > 0
            ? `${rows.length} bài · ${counts.published} đã đăng · ${counts.draft} nháp`
            : "Soạn và đăng bài hướng dẫn cho team."
        }
        action={
          <Button asChild>
            <Link href={"/admin/lessons/new" as Route}>
              <Plus aria-hidden />
              Tạo bài
            </Link>
          </Button>
        }
      />

      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={BookOpen} text="Chưa có bài nào. Tạo bài đầu tiên nhé." />
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-card p-3.5 shadow-card">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo tiêu đề bài học"
                aria-label="Tìm bài học"
                className="rounded-full pl-11"
              />
            </div>

            <div role="group" aria-label="Lọc theo trạng thái" className="flex gap-2">
              {STATUS_FILTERS.map((f) => (
                <Chip key={f.value} active={status === f.value} onClick={() => setStatus(f.value)}>
                  {f.label}
                  <span className={status === f.value ? "ml-1.5 text-white/75" : "ml-1.5 text-muted"}>
                    {counts[f.value]}
                  </span>
                </Chip>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={BookOpen} text="Không có bài nào phù hợp." />
            </Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/admin/lessons/${s.id}` as Route}
                    className="flex items-center gap-3 rounded-lg border border-line bg-card p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint text-brand-ink">
                      <BookOpen className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{s.title}</p>
                      <p className="truncate text-caption text-muted">
                        {DIFFICULTY_LABEL[s.difficulty]}
                        {s.durationMin ? ` · ${s.durationMin} phút` : ""} · Sửa {formatRelative(s.updatedAt)}
                      </p>
                    </div>
                    <Badge variant={s.status === "published" ? "success" : "neutral"}>
                      {s.status === "published" ? "Đã đăng" : "Nháp"}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
