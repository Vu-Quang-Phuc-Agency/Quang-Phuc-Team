"use client";
import { useCallback, useRef, useState } from "react";

// Kept outside React so coming back from a detail page shows the same number of items,
// which lets the browser restore the scroll position.
const remembered = new Map<string, number>();

/**
 * 🔒 Long lists draw in steps (docs/02-design-system.md §6): only the first `step` items are rendered,
 * and the next ones appear before the reader reaches the end. Put `sentinelRef` on an empty element after the list.
 */
export function useIncrementalList<T>(items: readonly T[], listKey: string, step = 36) {
  const [state, setState] = useState(() => ({ key: listKey, count: remembered.get(listKey) ?? step }));
  const count = state.key === listKey ? state.count : (remembered.get(listKey) ?? step);
  const observer = useRef<IntersectionObserver | null>(null);

  const sentinelRef = useCallback(
    (element: HTMLElement | null) => {
      observer.current?.disconnect();
      if (!element) return;
      observer.current = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          const next = count + step;
          remembered.set(listKey, next);
          setState({ key: listKey, count: next });
        },
        { rootMargin: "1200px 0px" },
      );
      observer.current.observe(element);
    },
    [count, listKey, step],
  );

  return { visible: items.slice(0, count), hasMore: count < items.length, sentinelRef };
}
