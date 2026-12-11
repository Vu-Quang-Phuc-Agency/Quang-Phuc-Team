"use server";
import { action } from "@/lib/action";
import { publicAction } from "@/lib/public-action";
import {
  adminNoteSchema,
  applicationIdSchema,
  applicationListSchema,
  approveApplicationSchema,
  createApplicationSchema,
  lookupApplicationSchema,
  rejectApplicationSchema,
  requestInfoSchema,
  startReviewSchema,
  updateApplicationSchema,
} from "./schemas";
import {
  approveApplication,
  getApplicationForAdmin,
  listApplicationsForAdmin,
  lookupApplication,
  rejectApplication,
  requestApplicationInfo,
  startApplicationReview,
  submitApplication,
  updateApplication,
  updateApplicationNote,
} from "./service";

const ONE_HOUR = 60 * 60 * 1000;

export const submitApplicationAction = publicAction({
  schema: createApplicationSchema,
  rateLimit: { scope: "application-submit", max: 4, windowMs: ONE_HOUR },
  handler: (input) => submitApplication(input),
});

export const lookupApplicationAction = publicAction({
  schema: lookupApplicationSchema,
  rateLimit: { scope: "application-lookup", max: 12, windowMs: ONE_HOUR },
  handler: (input) => lookupApplication(input),
});

export const updateApplicationAction = publicAction({
  schema: updateApplicationSchema,
  rateLimit: { scope: "application-update", max: 6, windowMs: ONE_HOUR },
  handler: (input) => updateApplication(input),
});

export const listApplicationsAction = action({
  schema: applicationListSchema,
  permission: "application:manage",
  handler: (input) => listApplicationsForAdmin(input),
});

export const getApplicationAction = action({
  schema: applicationIdSchema,
  permission: "application:manage",
  handler: (input) => getApplicationForAdmin(input.id),
});

export const startReviewAction = action({
  schema: startReviewSchema,
  permission: "application:manage",
  handler: (input, { user }) => startApplicationReview(user, input.id),
});

export const approveApplicationAction = action({
  schema: approveApplicationSchema,
  permission: "application:manage",
  handler: (input, { user }) => approveApplication(user, input.id, input.message),
});

export const rejectApplicationAction = action({
  schema: rejectApplicationSchema,
  permission: "application:manage",
  handler: (input, { user }) => rejectApplication(user, input.id, input.message),
});

export const requestApplicationInfoAction = action({
  schema: requestInfoSchema,
  permission: "application:manage",
  handler: (input, { user }) => requestApplicationInfo(user, input.id, input.requestedFields, input.message),
});

export const updateApplicationNoteAction = action({
  schema: adminNoteSchema,
  permission: "application:manage",
  handler: (input, { user }) => updateApplicationNote(user, input.id, input.internalNote),
});
