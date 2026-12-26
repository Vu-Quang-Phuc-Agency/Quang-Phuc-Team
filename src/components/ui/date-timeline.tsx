"use client";
import { Pin } from "lucide-react";
import { useEffect, useId, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { dayKeyInVietnam, formatDayHeading, formatDayShort, formatMonthShort } from "@/lib/format";
import { cn } from "@/lib/utils";

const UNDATED = "undated";
/** Above this many days the rail lists months instead of days. */
const MONTH_RAIL_FROM = 13;

type Group<T> = { key: string; label: string; items: T[] };

/**
 * 🔒 Date timeline (docs/02-design-system.md §6): "Đã ghim" first, then one section per Vietnam
 * calendar day, newest first, with sticky day headings and a jump rail on the right like a photo album.
 * Pass items already sorted newest first; `renderItems` draws one group (usually a grid).
 */
export function DateTimeline<T>({
  items,
  getDate,
  pinned = [],
  renderItems,
}: {
  items: readonly T[];
  getDate: (item: T) => Date | string | null;
  pinned?: readonly T[];
  renderItems: (items: T[]) => ReactNode;
}) {
  const baseId = useId();
  const groups = useMemo(() => {
    const now = new Date();
    const byKey = new Map<string, T[]>();
    for (const item of items) {
      const date = getDate(item);
      const key = date ? dayKeyInVietnam(date) : UNDATED;
      const bucket = byKey.get(key);
      if (bucket) bucket.push(item);
      else byKey.set(key, [item]);
    }
    const keys = [...byKey.keys()].sort((a, b) => {
      if (a === UNDATED) return 1;
      if (b === UNDATED) return -1;
      return b.localeCompare(a);
    });
    return keys.map<Group<T>>((key) => ({
      key,
      label: key === UNDATED ? "Chưa rõ ngày" : formatDayHeading(key, now),
      items: byKey.get(key) ?? [],
    }));
  }, [items, getDate]);

  const sectionId = (key: string) => `${baseId}-${key}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const active = useActiveSection(groups.map((group) => sectionId(group.key)));

  const rail = useMemo(() => {
    const now = new Date();
    const dated = groups.filter((group) => group.key !== UNDATED);
    if (dated.length < MONTH_RAIL_FROM) {
      return dated.map((group) => ({ key: group.key, label: formatDayShort(group.key, now), targets: [group.key] }));
    }
    const months = new Map<string, string[]>();
    for (const group of dated) {
      const month = group.key.slice(0, 7);
      months.set(month, [...(months.get(month) ?? []), group.key]);
    }
    return [...months.entries()].map(([month, keys]) => ({
      key: month,
      label: formatMonthShort(`${month}-01`, now),
      targets: keys,
    }));
  }, [groups]);
  const showRail = rail.length >= 2;
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  function jump(key: string) {
    document.getElementById(sectionId(key))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className={cn("flex flex-col gap-5", showRail && "pr-10 md:pr-14")}>
      {pinned.length > 0 ? (
        <section aria-labelledby={`${sectionId("pinned")}-h`} className="flex flex-col gap-2.5">
          <h2 id={`${sectionId("pinned")}-h`} className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Pin className="size-4 text-brand-ink" aria-hidden /> Đã ghim
          </h2>
          {renderItems([...pinned])}
        </section>
      ) : null}

      {groups.map((group) => (
        <section
          key={group.key}
          id={sectionId(group.key)}
          aria-labelledby={`${sectionId(group.key)}-h`}
          className="flex scroll-mt-20 flex-col gap-2.5"
        >
          <h2
            id={`${sectionId(group.key)}-h`}
            className="sticky top-16 z-20 -mx-1 flex items-baseline gap-2 rounded-sm bg-glass-strong px-1 py-2 text-sm font-semibold text-ink backdrop-blur-md"
          >
            {group.label}
            <span className="text-caption font-medium text-muted">{group.items.length}</span>
          </h2>
          {renderItems(group.items)}
        </section>
      ))}

      {/* Portalled: the page-enter animation leaves a transform that would pin a fixed child to the page. */}
      {showRail && mounted
        ? createPortal(
            <nav
              aria-label="Thanh thời gian"
              className="fixed top-1/2 right-1.5 z-30 flex max-h-[60dvh] -translate-y-1/2 flex-col items-stretch gap-0.5 overflow-y-auto rounded-full border border-glass-line bg-glass-strong px-1 py-2 shadow-float backdrop-blur-md md:right-3"
            >
              {rail.map((entry) => {
                const current = entry.targets.some((key) => sectionId(key) === active);
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => jump(entry.targets[0] ?? entry.key)}
                    aria-current={current ? "true" : undefined}
                    className={cn(
                      "rounded-full px-1.5 py-1 text-center text-caption leading-tight whitespace-nowrap transition-colors focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:outline-none",
                      current ? "bg-brand-tint font-semibold text-brand-ink" : "text-muted hover:text-ink",
                    )}
                  >
                    {entry.label}
                  </button>
                );
              })}
            </nav>,
            document.body,
          )
        : null}
    </div>
  );
}

const noopSubscribe = () => () => {};

/** Id of the day section currently at the top of the screen. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const joined = ids.join("|");

  useEffect(() => {
    const list = joined ? joined.split("|") : [];
    if (list.length === 0) return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = list.find((id) => visible.has(id));
        if (first) setActive(first);
      },
      // A section counts once it reaches the band just under the 64px top bar.
      { rootMargin: "-72px 0px -55% 0px" },
    );
    for (const id of list) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [joined]);

  return active;
}
