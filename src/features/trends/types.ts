/** One item returned by an automatic source. */
export type RawTrend = {
  type: "capcut_edit" | "sound";
  url: string;
  title: string;
  author: string;
  coverUrl: string | null;
  soundName: string | null;
  viewCount: number | null;
  useCount: number | null;
  /** When the item was posted upstream; seeds the first heat score before any snapshot exists. */
  postedAt?: Date | null;
};

/**
 * Automatic source adapter (docs/04-architecture.md §3.1).
 * Add an adapter here and it will be picked up by the manual scan.
 */
export interface TrendSource {
  readonly name: string;
  fetch(): Promise<RawTrend[]>;
}
