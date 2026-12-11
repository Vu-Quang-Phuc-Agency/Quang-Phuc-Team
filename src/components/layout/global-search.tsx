"use client";
import { useQuery } from "@tanstack/react-query";
import {
  BookMarked,
  BookOpen,
  Clapperboard,
  ClipboardList,
  Download,
  Flag,
  House,
  Images,
  LayoutDashboard,
  ListChecks,
  Layers,
  Search,
  Settings,
  TrendingUp,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { searchAction } from "@/features/search/actions";
import type { SearchItem } from "@/features/search/types";
import { unwrap } from "@/lib/result";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { cn } from "@/lib/utils";

type QuickLink = { href: Route; label: string; hint: string; icon: LucideIcon; ownerOnly?: boolean };

const MEMBER_QUICK_LINKS: QuickLink[] = [
  { href: "/overview", label: "Trang chủ", hint: "Việc cần làm và tiến độ của bạn", icon: House },
  { href: "/learn", label: "Học tập", hint: "Tìm bài học theo tên hoặc level", icon: BookOpen },
  { href: "/guides", label: "Hướng dẫn Edit", hint: "Video thực hành cho creator", icon: Clapperboard },
  { href: "/materials", label: "Kho tư liệu 9:16", hint: "Ảnh dọc 1080×1920", icon: Images },
  { href: "/articles", label: "Chính sách & Kiến thức", hint: "Quy định và tài liệu nội bộ", icon: BookMarked },
  { href: "/trends", label: "Xu hướng", hint: "Trend CapCut và nhạc đang hot", icon: TrendingUp },
  { href: "/download", label: "Tải TikTok", hint: "Tải video, ảnh, nhạc không logo", icon: Download },
  { href: "/tasks", label: "Việc của tôi", hint: "Việc được giao và video đã gửi", icon: ClipboardList },
  { href: "/profile", label: "Hồ sơ của tôi", hint: "Thông tin cá nhân và tài khoản", icon: UserRound },
];

const ADMIN_QUICK_LINKS: QuickLink[] = [
  { href: "/admin", label: "Bảng điều khiển", hint: "Việc quản trị cần xử lý", icon: LayoutDashboard },
  { href: "/admin/members", label: "Thành viên", hint: "Tìm và quản lý thành viên", icon: Users },
  { href: "/admin/lessons", label: "Bài học", hint: "Soạn và xuất bản bài học", icon: BookOpen },
  { href: "/admin/levels", label: "Lộ trình", hint: "Quản lý level và bài bắt buộc", icon: Layers },
  { href: "/admin/guides", label: "Hướng dẫn Edit", hint: "Đăng video hướng dẫn", icon: Clapperboard },
  { href: "/admin/materials", label: "Tư liệu 9:16", hint: "Chuẩn hoá ảnh 9:16", icon: Images },
  { href: "/admin/articles", label: "Bài viết", hint: "Chính sách và kiến thức", icon: BookMarked },
  { href: "/admin/trends", label: "Duyệt xu hướng", hint: "Hàng chờ và nguồn quét trend", icon: TrendingUp },
  { href: "/admin/tasks", label: "Giao việc", hint: "Tạo và duyệt việc cho thành viên", icon: ClipboardList },
  { href: "/admin/progress", label: "Tiến độ học", hint: "Bảng ma trận người × level", icon: ListChecks },
  { href: "/admin/reports", label: "Báo lỗi", hint: "Xử lý phản hồi của thành viên", icon: Flag },
  { href: "/admin/downloads", label: "Nhật ký tải", hint: "Lịch sử tải toàn team", icon: Download },
  {
    href: "/admin/settings",
    label: "Cài đặt",
    hint: "Giới hạn tải và cấu hình hệ thống",
    icon: Settings,
    ownerOnly: true,
  },
];

const GROUPS: { key: "skills" | "guides" | "materials" | "articles"; label: string; icon: LucideIcon }[] = [
  { key: "skills", label: "Bài học", icon: BookOpen },
  { key: "guides", label: "Hướng dẫn Edit", icon: Clapperboard },
  { key: "materials", label: "Tư liệu 9:16", icon: Images },
  { key: "articles", label: "Chính sách & Kiến thức", icon: BookMarked },
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase()
    .trim();
}

export function GlobalSearch({ scope = "member", isOwner = false }: { scope?: "member" | "admin"; isOwner?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q.trim(), 250);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const search = useQuery({
    queryKey: ["global-search", debouncedQ],
    queryFn: async () => unwrap(await searchAction({ q: debouncedQ })),
    enabled: scope === "member" && open && debouncedQ.length >= 2,
    staleTime: 30_000,
  });

  const links = useMemo(() => {
    const needle = normalize(q);
    const source = scope === "admin" ? ADMIN_QUICK_LINKS : MEMBER_QUICK_LINKS;
    return source.filter((item) => {
      if (item.ownerOnly && !isOwner) return false;
      if (!needle) return true;
      return normalize(`${item.label} ${item.hint}`).includes(needle);
    });
  }, [q, scope, isOwner]);

  const showResults = scope === "member" && debouncedQ.length >= 2;
  const groups = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        items: (search.data?.[group.key] ?? []) as SearchItem[],
      })),
    [search.data],
  );
  const total = search.data?.total ?? 0;
  const firstResult = groups.find((group) => group.items.length > 0)?.items[0];
  const firstLink = links[0];
  const hasResults = total > 0 || links.length > 0;
  const isAdminScope = scope === "admin";

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href as Route);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={isAdminScope ? "Tìm kiếm chức năng quản trị" : "Tìm kiếm nội dung và chức năng"}
          className="flex size-11 shrink-0 items-center justify-center gap-2.5 rounded-full border border-line bg-card-soft text-muted transition-colors hover:border-brand/30 hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none lg:h-10 lg:w-full lg:max-w-md lg:justify-start lg:px-4"
        >
          <Search className="size-5 shrink-0 lg:size-4" strokeWidth={1.75} aria-hidden />
          <span className="hidden truncate text-sm lg:inline">
            {isAdminScope ? "Tìm chức năng quản trị..." : "Tìm kiếm bài học, thư viện..."}
          </span>
          <kbd className="ml-auto hidden shrink-0 rounded-xs border border-line bg-card px-1.5 py-0.5 text-caption font-medium text-muted lg:block">
            Ctrl K
          </kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-3 top-[10vh] z-50 mx-auto max-h-[76dvh] w-auto max-w-xl overflow-hidden rounded-xl border border-line bg-card shadow-overlay sm:inset-x-6">
          <Dialog.Title className="sr-only">Tìm kiếm</Dialog.Title>
          <Dialog.Description className="sr-only">
            {isAdminScope
              ? "Tìm nhanh trang và chức năng trong không gian quản trị."
              : "Tìm bài học, hướng dẫn, tư liệu, bài viết, trang và chức năng trong ứng dụng."}
          </Dialog.Description>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (firstResult) go(firstResult.href);
              else if (isAdminScope && firstLink) go(firstLink.href);
              else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
            className="flex items-center gap-3 border-b border-line px-4"
          >
            <Search className="size-5 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
            <input
              autoFocus
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder={
                isAdminScope ? "Tìm thành viên, bài học, cài đặt..." : "Tìm bài học, hướng dẫn, tư liệu, bài viết..."
              }
              aria-label="Tìm kiếm"
              className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xs border border-line bg-surface px-2 py-1 text-caption font-medium text-muted hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none"
            >
              Esc
            </button>
          </form>

          <div className="max-h-[calc(76dvh-3.5rem)] overflow-y-auto p-2">
            {showResults ? (
              search.isPending ? (
                <div className="flex flex-col gap-2 px-1 py-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : search.isError ? (
                <p role="alert" className="rounded-md bg-danger-tint px-3 py-2 text-sm text-danger-ink">
                  Không tìm được nội dung. Hãy thử lại.
                </p>
              ) : total > 0 ? (
                <>
                  {groups
                    .filter((group) => group.items.length > 0)
                    .map(({ key, label, icon: Icon, items }) => (
                      <section key={key} aria-label={label}>
                        <p className="px-3 py-2 text-caption font-semibold text-muted">{label}</p>
                        <ul className="flex flex-col">
                          {items.slice(0, 4).map((item) => (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => go(item.href)}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
                              >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-brand-tint text-brand-ink">
                                  <Icon className="size-4" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                                  <span className="block truncate text-caption text-muted">
                                    {item.subtitle || item.meta}
                                  </span>
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  <button
                    type="button"
                    onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}
                    className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm font-semibold text-brand-ink transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
                  >
                    Xem tất cả {total} kết quả cho “{q.trim()}”
                  </button>
                </>
              ) : (
                <p className="px-3 py-4 text-sm text-muted">Không có nội dung nào khớp “{q.trim()}”.</p>
              )
            ) : null}

            {links.length > 0 ? (
              <section aria-label="Đi tới">
                <p className="px-3 py-2 text-caption font-semibold text-muted">
                  {showResults ? "Đi tới" : "Truy cập nhanh"}
                </p>
                <ul className="flex flex-col">
                  {links.map(({ href, label, hint, icon: Icon }) => (
                    <li key={href}>
                      <button
                        type="button"
                        onClick={() => go(href)}
                        className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface text-muted">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{label}</span>
                          <span className="block truncate text-caption text-muted">{hint}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {!hasResults ? (
              <p className="px-3 py-8 text-center text-sm text-muted">
                {isAdminScope
                  ? "Không tìm thấy chức năng phù hợp. Thử từ khóa ngắn hơn."
                  : "Không tìm thấy kết quả. Thử từ khóa ngắn hơn hoặc mở mục Học tập."}
              </p>
            ) : null}
          </div>
          <p className={cn("border-t border-line px-4 py-2 text-caption text-muted")}>
            Nhấn <span className="font-semibold text-ink">Enter</span> để mở kết quả đầu tiên ·{" "}
            <span className="font-semibold text-ink">Ctrl K</span> để đóng
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
