"use server";
import { z } from "zod";
import { action } from "@/lib/action";
import { announcementSchema } from "./schemas";
import { listAnnouncements, sendAnnouncement } from "./service";

export const sendAnnouncementAction = action({
  schema: announcementSchema,
  permission: "notification:send",
  handler: (input, { user }) => sendAnnouncement(user, input),
});

export const listAnnouncementsAction = action({
  schema: z.object({}),
  permission: "notification:send",
  handler: () => listAnnouncements(),
});
