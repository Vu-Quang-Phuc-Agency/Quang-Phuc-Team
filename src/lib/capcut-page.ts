import { z } from "zod";

export type CapcutTemplatePage = {
  templateId: string;
  title: string;
  description: string;
  coverUrl: string | null;
  /** Signed preview video; CapCut expires it after a few days, so never store it. */
  videoUrl: string | null;
  usageCount: number;
  likeCount: number;
  publishedAt: Date | null;
  author: { secUid: string; name: string; avatarUrl: string | null };
};

const PAGE_DATA = /<script[^>]*\bid="__MODERN_ROUTER_DATA__"[^>]*>([\s\S]*?)<\/script>/i;

const httpsUrl = z
  .string()
  .nullish()
  .transform((value) => (value?.startsWith("https://") ? value : null));

// Counts are required on purpose: if CapCut changes the page we must fail, never store a made-up 0.
const pageSchema = z.object({
  loaderData: z.object({
    $: z.object({
      templateDetail: z.object({
        templateId: z.string(),
        title: z.string().nullish(),
        desc: z.string().nullish(),
        coverUrl: httpsUrl,
        videoUrl: httpsUrl,
        usageAmount: z.number().int().nonnegative().max(2_147_483_647),
        likeAmount: z.number().int().nonnegative().max(2_147_483_647),
        createTime: z.number().int().positive().nullish(),
        author: z.object({
          name: z.string().nullish(),
          avatarUrl: httpsUrl,
          secUid: z.string().min(1).max(200),
        }),
      }),
    }),
  }),
});

/** Reads the template's own record, never the recommended templates listed on the same page. */
export function parseTemplatePage(html: string, templateId: string): CapcutTemplatePage | null {
  const match = html.match(PAGE_DATA);
  if (!match) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(match[1]);
  } catch {
    return null;
  }
  const parsed = pageSchema.safeParse(payload);
  if (!parsed.success) return null;
  const detail = parsed.data.loaderData.$.templateDetail;
  if (detail.templateId !== templateId) return null;

  return {
    templateId,
    title: (detail.title ?? "").trim().slice(0, 200),
    description: detail.desc ?? "",
    coverUrl: detail.coverUrl,
    videoUrl: detail.videoUrl,
    usageCount: detail.usageAmount,
    likeCount: detail.likeAmount,
    publishedAt: detail.createTime ? new Date(detail.createTime * 1000) : null,
    author: {
      secUid: detail.author.secUid,
      name: (detail.author.name ?? "").trim().slice(0, 100) || "Kênh chưa có tên",
      avatarUrl: detail.author.avatarUrl,
    },
  };
}
