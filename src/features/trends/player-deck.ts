/**
 * Which trend videos may hold memory and sound (docs/04-architecture.md §3.1.1). Phones can keep only a few
 * videos open, so the page keeps the last few tapped ones and lets go of the rest.
 */

export type DeckPlayer = {
  /** Stops playback and any pending retry; the loaded video stays. */
  stop: () => void;
  /** Lets go of the loaded video. */
  unload: () => void;
};

export const MAX_LOADED_VIDEOS = 3;

export function createPlayerDeck(limit = MAX_LOADED_VIDEOS) {
  let active: DeckPlayer | null = null;
  // Oldest first.
  let loaded: DeckPlayer[] = [];

  return {
    /** Makes `player` the only one playing and unloads the oldest ones beyond the limit. */
    take(player: DeckPlayer) {
      if (active && active !== player) active.stop();
      active = player;
      loaded = [...loaded.filter((other) => other !== player), player];
      while (loaded.length > limit) loaded.shift()?.unload();
    },
    /** The card left the page. */
    drop(player: DeckPlayer) {
      if (active === player) active = null;
      loaded = loaded.filter((other) => other !== player);
    },
  };
}

/** Waits before each automatic retry; after the last one the member is told and can tap again. */
export const RETRY_DELAYS_MS = [1_000, 3_000] as const;

/** No new data for this long while opening or buffering counts as a dropped connection. */
export const STALL_MS = 10_000;

/** `f=1`: the saved file; older cached redirects used the bare path. `r` skips a broken copy in the browser's cache. */
export function trendVideoSource(trendId: string, retryMark?: number): string {
  const base = `/api/trends/${trendId}/video?f=1`;
  return retryMark === undefined ? base : `${base}&r=${retryMark.toString(36)}`;
}
