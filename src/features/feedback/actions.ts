"use server";
import { action } from "@/lib/action";
import { publicAction } from "@/lib/public-action";
import { createFeedbackSchema, feedbackListSchema, updateFeedbackStatusSchema } from "./schemas";
import { listFeedbackForAdmin, submitFeedback, updateFeedbackStatus } from "./service";

const ONE_HOUR = 60 * 60 * 1000;

export const submitFeedbackAction = publicAction({
  schema: createFeedbackSchema,
  rateLimit: { scope: "feedback-submit", max: 6, windowMs: ONE_HOUR },
  handler: (input) => submitFeedback(input),
});

export const listFeedbackAction = action({
  schema: feedbackListSchema,
  permission: "feedback:manage",
  handler: (input) => listFeedbackForAdmin(input),
});

export const updateFeedbackStatusAction = action({
  schema: updateFeedbackStatusSchema,
  permission: "feedback:manage",
  handler: (input, { user }) => updateFeedbackStatus(user, input),
});
