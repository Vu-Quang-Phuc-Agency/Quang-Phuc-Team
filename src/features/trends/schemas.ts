import { z } from "zod";
import { categoryIdSchema } from "@/lib/categories";

/** Types an admin can add by link. */
export const TREND_TYPES = ["capcut_edit", "sound"] as const;
/** Every trend type, including hashtags found by the Gemini source (docs/01-scope.md §14). */
export const ALL_TREND_TYPES = ["capcut_edit", "sound", "hashtag"] as const;
export type TrendTypeValue = (typeof ALL_TREND_TYPES)[number];
export const TREND_TYPE_LABEL: Record<TrendTypeValue, string> = {
  capcut_edit: "Edit CapCut",
  sound: "Nhạc",
  hashtag: "Hashtag",
};
/** Source name of the Gemini + Google Search scan. */
export const GEMINI_SOURCE = "gemini";

export const addTrendSchema = z.object({
  url: z.string().trim().min(1, "Hãy dán link TikTok.").max(2048),
  type: z.enum(TREND_TYPES),
  note: z.string().trim().max(200, "Ghi chú tối đa 200 ký tự.").default(""),
  publishNow: z.boolean().default(false),
});

export const trendStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["published", "rejected", "pending"]),
});

export const trendPinSchema = z.object({ id: z.uuid(), pinned: z.boolean() });

/** Admin edit (docs/01-scope.md §12.3). `coverFileId: null` = show the source cover again. */
export const trendUpdateSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().max(200, "Tiêu đề tối đa 200 ký tự.").default(""),
  note: z.string().trim().max(200, "Ghi chú tối đa 200 ký tự.").default(""),
  categoryId: categoryIdSchema,
  coverFileId: z.uuid().nullable().default(null),
});
export type TrendUpdateInput = z.input<typeof trendUpdateSchema>;

export const deleteTrendSchema = z.object({ id: z.uuid() });

export const emptySchema = z.object({});

export const feedSchema = z.object({
  type: z.enum(["capcut_edit", "sound", "hashtag", "saved"]),
  range: z.enum(["all", "today", "week"]).default("all"),
});

export const queueSchema = z.object({ status: z.enum(["pending", "published", "rejected"]) });

export const savedTrendSchema = z.object({ trendId: z.uuid() });

/** Source name of templates pushed by the CapCut app scanner (docs/04-architecture.md §3.1.1). */
export const CAPCUT_APP_SOURCE = "capcut-app";

const MAX_COUNT = 2_147_483_647;
const count = z.number().int().nonnegative().max(MAX_COUNT).nullable().default(null);

export const pushedTemplateSchema = z.object({
  templateId: z.string().regex(/^\d{10,25}$/, "templateId không hợp lệ."),
  title: z
    .string()
    .trim()
    .max(500)
    .default("")
    .transform((value) => value.slice(0, 200)),
  author: z
    .string()
    .trim()
    .max(500)
    .default("")
    .transform((value) => value.slice(0, 100)),
  coverUrl: z
    .string()
    .max(2048)
    .nullish()
    .transform((value) => (value?.startsWith("https://") ? value : null)),
  useCount: count,
  viewCount: count,
  /** Unix seconds when the template was posted on CapCut. */
  postedAt: z
    .number()
    .int()
    .positive()
    .nullish()
    .transform((value) => (value ? new Date(value * 1000) : null)),
});

export const ingestSchema = z.object({
  source: z.literal(CAPCUT_APP_SOURCE),
  items: z
    .array(pushedTemplateSchema)
    .min(1, "Không có mẫu nào.")
    .max(100, "Tối đa 100 mẫu mỗi lần.")
    // Keep the first occurrence of each template so one batch never writes the same row twice.
    .transform((items) => items.filter((item, i) => items.findIndex((x) => x.templateId === item.templateId) === i)),
});

export type PushedTemplate = z.output<typeof pushedTemplateSchema>;

/** Scan station check-in (docs/04-architecture.md §3.1.1). */
export const agentPollSchema = z.object({
  bluestacks: z.boolean(),
  capcut: z.boolean(),
  busy: z.boolean().default(false),
});

/** Scan station's report when a scan ends. */
export const agentFinishSchema = z.object({
  ok: z.boolean(),
  message: z
    .string()
    .trim()
    .max(500)
    .transform((value) => value.slice(0, 300)),
  created: z.number().int().min(0).max(100_000).nullable().default(null),
});
