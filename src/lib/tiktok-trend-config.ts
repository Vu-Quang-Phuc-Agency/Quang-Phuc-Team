import { z } from "zod";
import { parseTikTokHandle } from "./tiktok-link";

export type TikTokHashtagEntry = {
  tag: string;
  challengeId: string | null;
  enabled: boolean;
};

export type TikTokTrendConfig = {
  hashtags: TikTokHashtagEntry[];
  watchlistAuthors: string[];
  maxAgeDays: 3 | 7 | 14;
  minViews: 0 | 10_000 | 20_000 | 50_000 | 100_000;
  itemsPerSource: 5 | 8 | 12 | 15;
  autoScanEnabled: boolean;
  autoDetectSounds: boolean;
  aiFilterEnabled: boolean;
};

export const MAX_AGE_DAY_OPTIONS = [3, 7, 14] as const;
export const MIN_VIEWS_OPTIONS = [0, 10_000, 20_000, 50_000, 100_000] as const;
export const ITEMS_PER_SOURCE_OPTIONS = [5, 8, 12, 15] as const;

export const MAX_HASHTAGS = 20;
export const MAX_WATCHLIST_AUTHORS = 50;

/** Verified default VN CapCut/music hashtags with their TikTok challenge IDs. */
export const DEFAULT_TIKTOK_HASHTAGS: readonly TikTokHashtagEntry[] = [
  { tag: "nhachaymoingay", challengeId: "1664402571548674", enabled: true },
  { tag: "capcutmaster", challengeId: "1680450777410562", enabled: true },
  { tag: "capcut", challengeId: "1663935709411330", enabled: true },
  { tag: "capcutpioneer", challengeId: "7356025154310733831", enabled: true },
  { tag: "pioneertemplate", challengeId: "7481262787990126614", enabled: true },
];

/** Quick-add suggestions shown in the admin config card. */
export const SUGGESTED_TIKTOK_HASHTAGS = ["capcutvn", "capcuttemplate", "editcapcut", "nhactrend", "xuhuong"] as const;

export const DEFAULT_TIKTOK_TREND_CONFIG: TikTokTrendConfig = {
  hashtags: DEFAULT_TIKTOK_HASHTAGS.map((item) => ({ ...item })),
  watchlistAuthors: [],
  maxAgeDays: 7,
  minViews: 20_000,
  itemsPerSource: 8,
  autoScanEnabled: true,
  autoDetectSounds: true,
  aiFilterEnabled: true,
};

const HASHTAG_PATTERN = /^[\p{L}\p{N}_]{2,40}$/u;

/** Strips leading `#` and spaces, lowercases, and validates a TikTok hashtag name. */
export function normalizeHashtag(input: string): string | null {
  const cleaned = input.trim().replace(/^#+/, "").toLowerCase();
  return HASHTAG_PATTERN.test(cleaned) ? cleaned : null;
}

const DEFAULT_CHALLENGE_BY_TAG = new Map(DEFAULT_TIKTOK_HASHTAGS.map((h) => [h.tag, h.challengeId]));

const hashtagEntrySchema = z.object({
  tag: z.string().trim().min(1).max(60),
  challengeId: z.string().trim().max(40).nullable().optional(),
  enabled: z.boolean().default(true),
});

export const tiktokTrendConfigSchema = z.object({
  hashtags: z
    .array(hashtagEntrySchema)
    .max(MAX_HASHTAGS, `Tối đa ${MAX_HASHTAGS} hashtag.`)
    .transform((items) => {
      const seen = new Set<string>();
      const out: TikTokHashtagEntry[] = [];
      for (const item of items) {
        const tag = normalizeHashtag(item.tag);
        if (!tag || seen.has(tag)) continue;
        seen.add(tag);
        const challengeId = item.challengeId?.trim() || DEFAULT_CHALLENGE_BY_TAG.get(tag) || null;
        out.push({ tag, challengeId, enabled: item.enabled });
      }
      return out;
    }),
  watchlistAuthors: z
    .array(z.string().trim().max(200))
    .max(MAX_WATCHLIST_AUTHORS, `Tối đa ${MAX_WATCHLIST_AUTHORS} kênh ưu tiên.`)
    .transform((items) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const raw of items) {
        const handle = parseTikTokHandle(raw)?.toLowerCase();
        if (!handle || seen.has(handle)) continue;
        seen.add(handle);
        out.push(handle);
      }
      return out;
    }),
  maxAgeDays: z.union([z.literal(3), z.literal(7), z.literal(14)]).default(7),
  minViews: z
    .union([z.literal(0), z.literal(10_000), z.literal(20_000), z.literal(50_000), z.literal(100_000)])
    .default(20_000),
  itemsPerSource: z.union([z.literal(5), z.literal(8), z.literal(12), z.literal(15)]).default(8),
  autoScanEnabled: z.boolean().default(true),
  autoDetectSounds: z.boolean().default(true),
  aiFilterEnabled: z.boolean().default(true),
});

export type TikTokTrendConfigInput = z.input<typeof tiktokTrendConfigSchema>;

/** Parses a stored JSON setting safely, falling back to defaults when absent or invalid. */
export function normalizeTikTokTrendConfig(raw: unknown): TikTokTrendConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_TIKTOK_TREND_CONFIG,
      hashtags: DEFAULT_TIKTOK_TREND_CONFIG.hashtags.map((h) => ({ ...h })),
      watchlistAuthors: [],
    };
  }
  const parsed = tiktokTrendConfigSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return {
    ...DEFAULT_TIKTOK_TREND_CONFIG,
    hashtags: DEFAULT_TIKTOK_TREND_CONFIG.hashtags.map((h) => ({ ...h })),
    watchlistAuthors: [],
  };
}
