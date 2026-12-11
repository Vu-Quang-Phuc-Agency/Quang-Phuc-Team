"use server";
import { action } from "@/lib/action";
import { createReport, listReportsForAdmin, resolveReport } from "./service";
import { createReportSchema, reportListSchema, resolveReportSchema } from "./schemas";

export const createReportAction = action({
  schema: createReportSchema,
  permission: "report:create",
  handler: (input, { user }) => createReport(user, input),
});

export const listReportsAction = action({
  schema: reportListSchema,
  permission: "report:manage",
  handler: (input) => listReportsForAdmin(input.status),
});

export const resolveReportAction = action({
  schema: resolveReportSchema,
  permission: "report:manage",
  handler: (input, { user }) => resolveReport(user, input.id, input.resolutionNote ?? ""),
});
