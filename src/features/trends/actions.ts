"use server";
import { after } from "next/server";
import { z } from "zod";
import { action } from "@/lib/action";
import { listCategories } from "@/lib/categories-server";
import { getCapcutScanState, requestCapcutScan } from "./capcut-agent";
import { getTrendCleanup, purgeOldTrends, setTrendAutoCleanup } from "./cleanup";
import {
  addManualTrend,
  deleteTrend,
  getScanStatus,
  getTikTokTrendConfigForAdmin,
  listFeed,
  listQueue,
  runScan,
  setTrendPinned,
  setTrendStatus,
  suggestTrend,
  toggleSavedTrend,
  updateTikTokTrendConfig,
  updateTrend,
} from "./service";
import {
  addTrendSchema,
  deleteTrendSchema,
  feedSchema,
  queueSchema,
  savedTrendSchema,
  suggestTrendSchema,
  tiktokTrendConfigSchema,
  trendPinSchema,
  emptySchema,
  trendAutoCleanupSchema,
  trendStatusSchema,
  trendUpdateSchema,
} from "./schemas";
import { queueTrendVideos } from "./video";

export const addTrendAction = action({
  schema: addTrendSchema,
  permission: "trend:approve",
  handler: async (input, { user }) => {
    const result = await addManualTrend(user, input);
    // Published trends get their video saved on the VPS right after the reply (docs/04-architecture.md §3.1.1).
    after(queueTrendVideos);
    return result;
  },
});

export const setTrendStatusAction = action({
  schema: trendStatusSchema,
  permission: "trend:approve",
  handler: async (input, { user }) => {
    const result = await setTrendStatus(user, input.id, input.status);
    if (input.status === "published") after(queueTrendVideos);
    return result;
  },
});

export const setTrendPinAction = action({
  schema: trendPinSchema,
  permission: "trend:approve",
  handler: (input, { user }) => setTrendPinned(user, input.id, input.pinned),
});

export const updateTrendAction = action({
  schema: trendUpdateSchema,
  permission: "trend:approve",
  handler: (input, { user }) => updateTrend(user, input),
});

export const listTrendCategoriesAction = action({
  schema: z.object({}),
  permission: "trend:read",
  handler: () => listCategories("trend"),
});

export const deleteTrendAction = action({
  schema: deleteTrendSchema,
  permission: "trend:approve",
  handler: (input, { user }) => deleteTrend(user, input.id),
});

export const getTrendCleanupAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: () => getTrendCleanup(),
});

export const purgeOldTrendsAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: (_input, { user }) => purgeOldTrends(user),
});

export const setTrendAutoCleanupAction = action({
  schema: trendAutoCleanupSchema,
  permission: "trend:approve",
  handler: ({ enabled }, { user }) => setTrendAutoCleanup(user, enabled),
});

export const listTrendFeedAction = action({
  schema: feedSchema,
  permission: "trend:read",
  handler: async (input, { user }) => {
    const items = await listFeed(input, user.id);
    // Cards still preparing their video: make sure the download queue is running.
    if (items.some((item) => item.hasVideo && !item.videoReady && !item.videoGaveUp)) {
      after(queueTrendVideos);
    }
    return items;
  },
});

export const listTrendQueueAction = action({
  schema: queueSchema,
  permission: "trend:approve",
  handler: (input) => listQueue(input.status),
});

export const runTrendScanAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: async () => {
    const results = await runScan();
    // New trends are published straight away: start saving their watermark-free videos.
    after(queueTrendVideos);
    return results;
  },
});

export const getTrendScanStatusAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: () => getScanStatus(),
});

export const toggleSavedTrendAction = action({
  schema: savedTrendSchema,
  permission: "trend:read",
  handler: (input, { user }) => toggleSavedTrend(user.id, input.trendId),
});

/** "Quét CapCut": asks the scan station on the BlueStacks PC to scan about 20 templates. */
export const requestCapcutScanAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: async () => requestCapcutScan(),
});

export const getCapcutScanStateAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: async () => getCapcutScanState(),
});

export const getTikTokTrendConfigAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: () => getTikTokTrendConfigForAdmin(),
});

export const updateTikTokTrendConfigAction = action({
  schema: tiktokTrendConfigSchema,
  permission: "trend:approve",
  handler: (input, { user }) => updateTikTokTrendConfig(user, input),
});

export const suggestTrendAction = action({
  schema: suggestTrendSchema,
  permission: "trend:read",
  handler: (input, { user }) => suggestTrend(user, input),
});
