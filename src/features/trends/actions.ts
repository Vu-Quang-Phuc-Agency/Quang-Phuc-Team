"use server";
import { action } from "@/lib/action";
import {
  addManualTrend,
  deleteTrend,
  getScanStatus,
  listFeed,
  listQueue,
  listSkillOptions,
  runScan,
  setTrendPinned,
  setTrendSkill,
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
  trendSkillListSchema,
  trendSkillSchema,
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

export const listTrendSkillOptionsAction = action({
  schema: trendSkillListSchema,
  permission: "trend:approve",
  handler: () => listSkillOptions(),
});

export const runTrendScanAction = action({
  schema: trendSkillListSchema,
  permission: "trend:approve",
  handler: () => runScan(),
});

export const getTrendScanStatusAction = action({
  schema: trendSkillListSchema,
  permission: "trend:approve",
  handler: () => getScanStatus(),
});

export const setTrendSkillAction = action({
  schema: trendSkillSchema,
  permission: "trend:approve",
  handler: (input, { user }) => setTrendSkill(user, input.id, input.skillId),
});

export const toggleSavedTrendAction = action({
  schema: savedTrendSchema,
  permission: "trend:read",
  handler: (input, { user }) => toggleSavedTrend(user.id, input.trendId),
});
