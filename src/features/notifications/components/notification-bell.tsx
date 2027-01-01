"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { cn } from "@/lib/utils";
import { listNotificationsAction, markAllReadAction, unreadCountAction } from "../actions";

/** Header bell: unread count, and a sheet with the latest items. Refreshed by realtime events. */
export function NotificationBell({ initialCount }: { initialCount?: number }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const markedRef = useRef(false);

  const count = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => unwrap(await unreadCountAction({})),
    initialData: initialCount,
    staleTime: 60_000,
    refetchInterval: 10 * 60_000,
  });
  const list = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: async () => unwrap(await listNotificationsAction({})),
    enabled: open,
  });

  const unread = count.data ?? 0;

  // Mark as read only after the list is loaded so the unread highlight stays visible for this open.
  useEffect(() => {
    if (!open) {
      markedRef.current = false;
      return;
    }
    if (markedRef.current || unread === 0 || !list.isSuccess) return;
    markedRef.current = true;
    void markAllReadAction({}).then(() => queryClient.invalidateQueries({ queryKey: ["notifications", "unread"] }));
  }, [open, unread, list.isSuccess, queryClient]);

  return (
    <>
      <button
        type="button"
        className="relative flex size-11 items-center justify-center rounded-full border border-line bg-card transition-transform focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:scale-95"
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        onClick={() => setOpen(true)}
      >
        <Bell className="size-5 text-ink" strokeWidth={1.75} aria-hidden />
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-solid px-1.5 text-caption font-bold text-white ring-2 ring-card">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen} title="Thông báo">
        {list.isPending ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : list.isError ? (
          <p role="alert" className="text-sm text-danger-ink">
            {list.error.message}
          </p>
        ) : list.data.length === 0 ? (
          <EmptyState icon={Bell} text="Chưa có thông báo nào." />
        ) : (
          <ul className="flex flex-col gap-1">
            {list.data.map((n) => {
              const content = (
                <div className={cn("flex items-start gap-3 rounded-md px-3 py-3", !n.readAt && "bg-brand-tint/60")}>
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      n.readAt ? "bg-line" : "bg-brand ring-2 ring-brand/20",
                    )}
                    aria-hidden
                  />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className={cn("text-sm text-ink", !n.readAt && "font-semibold")}>{n.title}</span>
                    {n.body ? <span className="text-caption text-body">{n.body}</span> : null}
                    <span className="text-caption text-muted">{formatRelative(n.createdAt)}</span>
                  </div>
                </div>
              );
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link
                      href={n.link as Route}
                      onClick={() => setOpen(false)}
                      className="block rounded-md transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none active:bg-surface/70"
                    >
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>
    </>
  );
}
