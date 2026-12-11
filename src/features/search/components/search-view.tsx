"use client";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, BookOpen, Clapperboard, Images, Search } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { unwrap } from "@/lib/result";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { searchAction } from "../actions";
import type { SearchItem } from "../types";

const LIBRARY_LINKS = [
  { href: "/guides" as Route, label: "Hướng dẫn Edit", icon: Clapperboard, hint: "Video thực hành" },
  { href: "/materials" as Route, label: "Kho tư liệu 9:16", icon: Images, hint: "Ảnh dọc 1080×1920" },
  { href: "/articles" as Route, label: "Chính sách & Kiến thức", icon: BookMarked, hint: "Quy định và tài liệu" },
];

export function SearchView({ initialQuery = "" }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const debouncedQ = useDebouncedValue(q.trim(), 250);
  const query = useQuery({
    queryKey: ["search", debouncedQ],
    queryFn: async () => unwrap(await searchAction({ q: debouncedQ })),
    enabled: debouncedQ.length >= 1,
  });
  const groups = query.data;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-h1 font-bold">Tìm kiếm</h1>
        <p className="mt-1 text-sm text-body">Bài học, hướng dẫn, tư liệu và bài viết trong một chỗ.</p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          autoFocus
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Nhập từ khóa..."
          aria-label="Tìm kiếm nội dung"
          className="rounded-full pl-11"
        />
      </div>

      {debouncedQ.length === 0 ? (
        <ul className="grid gap-2 sm:grid-cols-3">
          {LIBRARY_LINKS.map(({ href, label, icon: Icon, hint }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex h-full flex-col gap-2 rounded-lg border border-line bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
              >
                <span className="flex size-10 items-center justify-center rounded-md bg-brand-tint text-brand-ink">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-semibold text-ink">{label}</span>
                <span className="text-caption text-muted">{hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : query.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      ) : query.isError ? (
        <Card>
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        </Card>
      ) : groups && groups.total === 0 ? (
        <Card>
          <EmptyState icon={Search} text={`Không có kết quả nào cho “${debouncedQ}”.`} />
        </Card>
      ) : groups ? (
        <div className="flex flex-col gap-5">
          <ResultGroup title="Bài học" icon={BookOpen} items={groups.skills} />
          <ResultGroup title="Hướng dẫn Edit" icon={Clapperboard} items={groups.guides} />
          <ResultGroup title="Kho tư liệu 9:16" icon={Images} items={groups.materials} />
          <ResultGroup title="Chính sách & Kiến thức" icon={BookMarked} items={groups.articles} />
        </div>
      ) : null}
    </div>
  );
}

function ResultGroup({ title, icon: Icon, items }: { title: string; icon: typeof BookOpen; items: SearchItem[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-2 flex items-center gap-2 text-h3 font-semibold text-ink">
        <Icon className="size-4 text-muted" aria-hidden /> {title}
      </h2>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={item.href as Route}
              className="flex flex-col rounded-lg border border-line bg-card px-4 py-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-float focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:translate-y-0 active:scale-[0.99]"
            >
              <span className="text-sm font-semibold text-ink">{item.title}</span>
              {item.subtitle ? <span className="line-clamp-1 text-caption text-muted">{item.subtitle}</span> : null}
              <span className="mt-0.5 text-caption text-muted">{item.meta}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
