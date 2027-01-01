"use client";
import { Pin } from "lucide-react";
import { useId, useMemo, type ReactNode } from "react";
import { dayKeyInVietnam, formatDayHeading } from "@/lib/format";

const UNDATED = "undated";

type Group<T> = { key: string; label: string; items: T[] };

/**
 * 🔒 Date timeline (docs/02-design-system.md §6): "Đã ghim" first, then one section per Vietnam
 * calendar day, newest first, with sticky day headings like a photo album.
 * Pass items already sorted newest first; `renderItems` draws one group (usually a grid).
 */
export function DateTimeline<T>({
  items,
  getDate,
  pinned = [],
  allItems,
  renderItems,
}: {
  items: readonly T[];
  getDate: (item: T) => Date | string | null;
  pinned?: readonly T[];
  /** When `items` is only the first part of a list, the whole list, so day headings show the full count. */
  allItems?: readonly T[];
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

  const totals = useMemo(() => {
    if (!allItems) return null;
    const counts = new Map<string, number>();
    for (const item of allItems) {
      const date = getDate(item);
      const key = date ? dayKeyInVietnam(date) : UNDATED;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [allItems, getDate]);

  const headingId = (key: string) => `${baseId}-${key}-h`.replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <div className="flex flex-col gap-5">
      {pinned.length > 0 ? (
        <section aria-labelledby={headingId("pinned")} className="flex flex-col gap-2.5">
          <h2 id={headingId("pinned")} className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Pin className="size-4 text-brand-ink" aria-hidden /> Đã ghim
          </h2>
          {renderItems([...pinned])}
        </section>
      ) : null}

      {groups.map((group) => (
        <section key={group.key} aria-labelledby={headingId(group.key)} className="flex flex-col gap-2.5">
          <h2
            id={headingId(group.key)}
            suppressHydrationWarning // "Hôm nay" turns into "Hôm qua" at midnight
            className="sticky top-16 z-20 -mx-1 flex items-baseline gap-2 rounded-sm bg-bg px-1 py-2 text-sm font-semibold text-ink"
          >
            {group.label}
            <span className="text-caption font-medium text-muted">{totals?.get(group.key) ?? group.items.length}</span>
          </h2>
          {renderItems(group.items)}
        </section>
      ))}
    </div>
  );
}
