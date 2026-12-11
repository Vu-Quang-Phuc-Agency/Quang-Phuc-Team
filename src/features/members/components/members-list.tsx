"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ListPlus, Plus, Search, UserRound } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { ROLE_LABELS, isRole } from "@/lib/permissions";
import { unwrap } from "@/lib/result";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { listMembers } from "../actions";
import { BulkCreateMembersForm } from "./bulk-create-members-form";
import { CreateMemberForm } from "./create-member-form";
import type { LIST_FILTERS, MEMBER_SORTS } from "../schemas";

type Filter = (typeof LIST_FILTERS)[number];
type Sort = (typeof MEMBER_SORTS)[number];

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "active", label: "Đang làm" },
  { value: "paused", label: "Tạm nghỉ" },
  { value: "left", label: "Đã nghỉ" },
  { value: "banned", label: "Đã khóa" },
];

const SORTS: { value: Sort; label: string }[] = [
  { value: "name", label: "Tên A→Z" },
  { value: "newest", label: "Mới vào trước" },
  { value: "online", label: "Online trước" },
  { value: "level", label: "Level cao nhất" },
];

const STATUS_LABEL: Record<string, { label: string; variant: "success" | "warning" | "neutral" }> = {
  active: { label: "Đang làm", variant: "success" },
  paused: { label: "Tạm nghỉ", variant: "warning" },
  left: { label: "Đã nghỉ", variant: "neutral" },
};

export function MembersList({ isOwner }: { isOwner: boolean }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [creating, setCreating] = useState(false);
  const [bulkCreating, setBulkCreating] = useState(false);
  const debouncedQ = useDebouncedValue(q.trim(), 300);

  const query = useQuery({
    queryKey: ["members", debouncedQ, filter, sort],
    queryFn: async () => unwrap(await listMembers({ q: debouncedQ || undefined, filter, sort })),
    placeholderData: keepPreviousData,
    // Presence ("online" dot) is computed from lastSeenAt, so refresh it periodically.
    refetchInterval: 60_000,
  });

  const members = query.data?.members ?? [];
  const counts = query.data?.counts;
  const countFor = useMemo(() => {
    const map: Record<Filter, number> = {
      all: counts?.total ?? 0,
      active: counts?.active ?? 0,
      paused: counts?.paused ?? 0,
      left: counts?.left ?? 0,
      banned: counts?.banned ?? 0,
    };
    return map;
  }, [counts]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Thành viên"
        description={counts ? `${counts.total} người · ${counts.online} online` : "Đang tải…"}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setBulkCreating(true)}>
              <ListPlus aria-hidden />
              Tạo nhanh
            </Button>
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden />
              Tạo tài khoản
            </Button>
          </div>
        }
      />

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
            placeholder="Tìm theo tên, tên đăng nhập, SĐT, email, Facebook hoặc ID CapCut"
            aria-label="Tìm thành viên"
            className="rounded-full pl-11"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div
            role="group"
            aria-label="Lọc theo trạng thái"
            className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-1 sm:px-0 sm:pb-0"
          >
            {FILTERS.map((f) => (
              <Chip key={f.value} active={filter === f.value} onClick={() => setFilter(f.value)}>
                {f.label}
                <span className={filter === f.value ? "ml-1.5 text-white/75" : "ml-1.5 text-muted"}>
                  {countFor[f.value]}
                </span>
              </Chip>
            ))}
          </div>
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label="Sắp xếp thành viên"
            className="h-11 shrink-0 rounded-full py-0 text-base font-semibold sm:w-44"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[72px] w-full rounded-lg" />
          ))}
        </div>
      ) : query.isError ? (
        <QueryError message={query.error.message} onRetry={() => query.refetch()} />
      ) : members.length === 0 ? (
        <Card>
          <EmptyState icon={UserRound} text="Chưa có thành viên nào phù hợp." />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {members.map((m) => {
            const online = m.isOnline;
            const level =
              m.level?.currentLevelNumber != null
                ? `L${m.level.currentLevelNumber} · ${m.level.requiredDone}/${m.level.requiredTotal} bài`
                : "Chưa xếp level";
            const status = m.banned
              ? { label: "Đã khóa", variant: "danger" as const }
              : (STATUS_LABEL[m.status] ?? STATUS_LABEL.active);
            return (
              <li key={m.id}>
                <Link
                  href={`/admin/members/${m.id}` as Route}
                  className="flex items-center gap-3 rounded-lg border border-line bg-card p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
                >
                  <div className="relative">
                    <Avatar name={m.name} src={m.image} size={40} />
                    {online ? (
                      <span
                        className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-card bg-success"
                        role="img"
                        aria-label="Đang online"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{m.name}</p>
                    <p className="truncate text-caption text-muted">
                      @{m.username} · {level} · {m.lastSeenAt ? formatRelative(m.lastSeenAt) : "Chưa đăng nhập"}
                      {m.mustCompleteProfile ? " · Chưa hoàn thiện hồ sơ" : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={status.variant}>{status.label}</Badge>
                    {isRole(m.role) && m.role !== "member" ? (
                      <span className="text-caption text-muted">{ROLE_LABELS[m.role]}</span>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={creating}
        onOpenChange={setCreating}
        title="Tạo tài khoản"
        description="Admin tạo, thành viên đăng nhập, đổi mật khẩu rồi hoàn thiện hồ sơ."
      >
        <CreateMemberForm isOwner={isOwner} onDone={() => setCreating(false)} />
      </Sheet>

      <Sheet
        open={bulkCreating}
        onOpenChange={setBulkCreating}
        title="Tạo nhanh tài khoản"
        description="Dán danh sách, mỗi dòng một thành viên. Mật khẩu tạm hiện một lần để bạn gửi lại."
      >
        <BulkCreateMembersForm onDone={() => setBulkCreating(false)} />
      </Sheet>
    </div>
  );
}
