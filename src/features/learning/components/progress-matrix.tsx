"use client";
import { useQuery } from "@tanstack/react-query";
import { Search, Users } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { unwrap } from "@/lib/result";
import { getLearningMatrix } from "../actions";

/** Admin view: who has finished how many required skills in each level. Live via learning.updated events. */
export function ProgressMatrix() {
  const [q, setQ] = useState("");
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const query = useQuery({
    queryKey: ["learning-matrix"],
    queryFn: async () => unwrap(await getLearningMatrix({})),
  });

  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const totals = new Map((query.data?.levels ?? []).map((level) => [level.id, level.total]));
    return rows.filter((row) => {
      if (needle && !`${row.name} ${row.username ?? ""}`.toLowerCase().includes(needle)) return false;
      if (!onlyIncomplete) return true;
      return row.cells.some((cell) => cell.done < (totals.get(cell.levelId) ?? 0));
    });
  }, [rows, q, onlyIncomplete, query.data?.levels]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Tiến độ học"
        description={`${query.data ? `${rows.length} thành viên · ` : ""}Số bài bắt buộc đã học xong trên tổng số bài của từng level.`}
      />

      {query.data && query.data.levels.length > 0 ? (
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
              placeholder="Tìm theo tên hoặc tên đăng nhập"
              aria-label="Tìm thành viên"
              className="rounded-full pl-11"
            />
          </div>
          <div>
            <Chip active={onlyIncomplete} onClick={() => setOnlyIncomplete((value) => !value)}>
              Chỉ người chưa xong
            </Chip>
          </div>
        </>
      ) : null}

      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : query.data.levels.length === 0 ? (
        <Card>
          <EmptyState icon={Users} text="Chưa có level nào. Tạo level ở mục Lộ trình trước." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={Users} text="Không có thành viên nào phù hợp." />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-surface/70">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 bg-surface px-3 py-3 text-left font-semibold whitespace-nowrap text-ink"
                  >
                    Thành viên
                  </th>
                  {query.data.levels.map((l) => (
                    <th
                      key={l.id}
                      scope="col"
                      className="px-3 py-3 text-center font-semibold whitespace-nowrap text-ink"
                    >
                      L{l.number}
                      <span className="block text-caption font-normal text-muted">{l.total} bài</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-t border-line">
                    <td className="sticky left-0 z-10 bg-card-hover px-3 py-2.5">
                      <Link
                        href={`/admin/members/${row.id}` as Route}
                        className="flex items-center gap-2 transition-opacity active:opacity-70"
                      >
                        <Avatar name={row.name} src={row.image} size={32} />
                        <div className="min-w-0">
                          <p className="max-w-40 truncate font-semibold text-ink">{row.name}</p>
                          <p className="text-caption text-muted">@{row.username}</p>
                        </div>
                      </Link>
                    </td>
                    {row.cells.map((cell) => {
                      const total = query.data.levels.find((l) => l.id === cell.levelId)?.total ?? 0;
                      const complete = total > 0 && cell.done === total;
                      return (
                        <td key={cell.levelId} className="px-3 py-2.5 text-center">
                          <span
                            className={
                              complete
                                ? "inline-block rounded-full bg-success-tint px-2.5 py-1 font-semibold text-success-ink tabular-nums"
                                : "inline-block rounded-full bg-surface px-2.5 py-1 text-body tabular-nums"
                            }
                          >
                            {cell.done}/{total}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
