"use server";
import { action } from "@/lib/action";
import { getCapcutScanState, requestCapcutScan } from "./capcut-agent";
import {
  addManualTrend,
  deleteTrend,
  getScanStatus,
  listFeed,
  listQueue,
  runScan,
  setTrendPinned,
  setTrendStatus,
  toggleSavedTrend,
} from "./service";
import {
  addTrendSchema,
  deleteTrendSchema,
  feedSchema,
  queueSchema,
  savedTrendSchema,
  trendPinSchema,
  emptySchema,
  trendStatusSchema,
} from "./schemas";

export const addTrendAction = action({
  schema: addTrendSchema,
  permission: "trend:approve",
  handler: (input, { user }) => addManualTrend(user, input),
});

export const setTrendStatusAction = action({
  schema: trendStatusSchema,
  permission: "trend:approve",
  handler: (input, { user }) => setTrendStatus(user, input.id, input.status),
});

export const setTrendPinAction = action({
  schema: trendPinSchema,
  permission: "trend:approve",
  handler: (input, { user }) => setTrendPinned(user, input.id, input.pinned),
});

export const deleteTrendAction = action({
  schema: deleteTrendSchema,
  permission: "trend:approve",
  handler: (input, { user }) => deleteTrend(user, input.id),
});

export const listTrendFeedAction = action({
  schema: feedSchema,
  permission: "trend:read",
  handler: (input, { user }) => listFeed(input, user.id),
});

export const listTrendQueueAction = action({
  schema: queueSchema,
  permission: "trend:approve",
  handler: (input) => listQueue(input.status),
});

export const runTrendScanAction = action({
  schema: emptySchema,
  permission: "trend:approve",
  handler: () => runScan(),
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
