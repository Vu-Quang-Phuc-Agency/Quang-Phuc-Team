"use server";
import { z } from "zod";
import { action } from "@/lib/action";
import { serviceRecordSchema } from "./schemas";
import { createServiceRecord, deleteServiceRecord, getSystemOverview, updateServiceRecord } from "./service";

export const getSystemOverviewAction = action({
  schema: z.object({}),
  permission: "system:settings",
  handler: () => getSystemOverview(),
});

export const saveServiceRecordAction = action({
  schema: z.object({ id: z.uuid().nullable(), record: serviceRecordSchema }),
  permission: "system:settings",
  handler: ({ id, record }, { user }) =>
    id ? updateServiceRecord(user, id, record) : createServiceRecord(user, record),
});

export const deleteServiceRecordAction = action({
  schema: z.object({ id: z.uuid() }),
  permission: "system:settings",
  handler: ({ id }, { user }) => deleteServiceRecord(user, id),
});
